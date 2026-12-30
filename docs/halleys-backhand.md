# Halley's Backhand

Route `/halleys-backhand`. Rules, paint and sound done; not in the arcade menu yet. Built on 30-12-2026.

A sport played on the moon with a comet that somebody caught. Every hit makes it hotter, faster and worth more. Nine rivals, each with a habit that leaves one shot open; Halley, whose backhand nobody has returned, is the last.

## Files

- `lib/halley-rivals.ts`: the nine rivals, what each has learnt a year later, and the shelf. Data only.
- `lib/halley-state.ts` (numbers, state, help and habits in force), `halley-shots.ts` (aim, flight, what each habit makes of a shot), `halley-game.ts` (one tick, points, and the door to the other two). 60 ticks a second, seeded, plain-data state: a copy plays on by itself, which is how the replay works.
- `lib/halley-bot.ts`: players made of code. They act on what is drawn, late; they never read where the comet will really land.
- `lib/halley-save.ts`: the save (`halleys-backhand-1`).
- `lib/halley-clay.ts`: what everything is made of (see below).
- `lib/halley-kit.ts` (how a place is built), `halley-places.ts` (the nine: shapes, light, floor, seats).
- `lib/halley-scene.ts` (comet, light, camera, the face panel, the last point), `halley-court.ts` (floor, crowd, chair, sky), `halley-actors.ts` (how everybody moves, and every ending), `halley-figures.ts` and `halley-bodies.ts` (the rivals' bodies), `halley-chin.ts` (Dora and Enzo: fur, kit, arms, tail, face), `halley-fire.ts` (which point fires which piece of a place), `halley-tail.ts` (the comet's tail), `halley-title.ts` (the loop behind the title), `halley-fx.ts` (sparks, dust, blast).
- `lib/halley-load.ts`: gets the picture ready without ever holding up the page (see "Getting ready").
- `lib/halley-sound.ts` (instruments and calls), `halley-tunes.ts` (nine tunes, data), `app/halleys-backhand/`, `public/halley/` (tiles and clay for the cards, 0.3 MB).

## Clay and glaze

Everything is unfired clay until the comet's heat passes. Heat is kept for each slab in `halley-court.ts` (`fi` fired, `cz` how far the crackle has spread), driven by rule ticks and never by frames, so the replay and slow machines show the same floor. It changes no rule.

- `dress(material, …)` in `halley-clay.ts` turns any material into clay: thumb marks, dust, then glaze that is thin on edges and thick in hollows, crackle, and a mirror of the comet and the sky worked out in the shader.
- **Every point she wins fires a slice of the place** (`halley-fire.ts`): a ring of heat runs out from where the comet came down, and about a sixth of the houses, hills, slabs beside the court, crowd and net keep their colour, nearest to the landing first, as the camera sees it. The match point takes the rest. A lost point fires nothing. Each piece built with `Kit` is fired by itself; `k.one(…)` makes several count as one. Halley's place stays raw until the last point.
- **Raw clay is not one grey.** Each place names its own clay, slabs, people and rival (`clay`, `ground`, `folk`, `body`) and its own sky (`low0`, `sky`, `top`, `glow`).
- `NINE` holds a place's glazes. `vein` fills the cracks (Halley's gold), `oil` adds silver beads (the covered sun).
- Heat is the only thing that gives off warm light. Cooled honey and rust are dark; only a hot crater glows. Blast soot on Dora is a smoky glaze that wears off over the next rally.
- A beaten rival is fired in his own colours and sits in the front row from then on.
- **Dora and Enzo** are posed, not played from clips: `pose(d, moves)` takes a way of holding the bat (`HOLD`) and says where every joint goes. The bat is the leading part and the nearer paw follows it, so it can never float.
- The comet's tail grows with the number on it, in steps at 10, 20 and 30. It thins out beside whoever is playing and lies under the marks on the floor.
- The last point: `K.ring` runs out from the court and fires everything it passes in all nine colours.
- **The gold line.** In the last match the court lines turn gold as Halley's floor is fired, so that the edge can be found at a glance: on white glaze a white line was lost, most of all in the second year. It goes out when the last ring starts to run (`K.ring`), and nothing of it is left in the ending.
- **Later years** keep last year's colours on the houses, hills and crowd; each court starts raw, and every point fires last year's colours over into those of another place.
- The pictures on the cards were painted with the Codex image tool: `rivals.webp` (nine fired over nine raw), `shelf.webp`, `clay.webp`.

## The rules in short

- Arrows run until she is within reach of the ring (`GRAB`, 2 m; less in the dark). From there she takes the last steps herself (`p.set`, `take`) and the arrows only aim until the hit: nothing walks her out. The same after Space for a smash, a dive or a brace. A new comet lets her go. An arrow still held from aiming cannot pull her away from the middle straight after the hit (`mute`).
- **The aim mark** on his side is where this shot will come down: `shot()` works it out for the mark and for the hit alike, so it is never wrong. Nothing held: the middle. It is gold where he is weak, while hints are on.
- Hitting is by itself when she stands in the ring; the middle of the ring is gold. Somebody who only just gets there still sends back a plain one. Space smashes a high ball, dives for a far one and braces for a heavy one. Escape pauses.
- Every hit heats the comet: bigger, faster, worth more. At 18 it bursts on whoever has to take it next, but on a rival only in a point where he has been undone. Over the last ten the number goes from white through yellow to red and the comet beats faster; `limit()` knows one hit ahead whose side it will be, and the page says so.
- First to six points; seven against Halley.
- **The first match teaches**, one thing at a time, by doing: run to the ring, aim, a short one, smash. The page counts what has been done (`teach`), and draws the keys where they count. Until her first point a miss costs nothing: the comet bounces on and the point goes on (`lesson`, `b2`). After 20 seconds without a point Gulp slows down little by little (`tired`), and nothing says so. A flop leaves him no last-ditch save (`flat`). In this match alone a short one makes him flop every time, unless he has just been caught and stands at the net on purpose; he places less wide, and heat quickens the comet less (`paceOf`).
- **The gate.** From the third match on a rival gets to everything that is not smashed, unless his own habit has just been used against him (`gated`, `undo` in `seen`). Then he throws himself, sends it up high, and the smash wins it.
- Guessing his covered side is punished with a big fast one. No side is the right answer three times running (`swap`).
- **Not yet.** As the match goes on he gets a last-ditch save or two a point (`guts` in the rivals table): he leaps at a lost one, the comet cools a little and the rally goes on. Early points have none, so rallies grow.
- The same shot three times running is read and comes back harder (from match two). Wild smashes and digs cost more each time in a point.
- **Help after losing.** Losing is no way round the trick. The first two matches lost in a row make the habit easier to see and to use (`show`); only from the third on does the rival slow down as well (`ease`).
- **Heron call.** Once a point, Space as the comet flies off: he shows his habit at once. **Big pan.** Once a point, Space as it lands: a hard drive.
- No habit is shown with less than half a second to see it in before her feet set (`SEE`). Each has a pose, a sound and a mark on the floor.
- **The second year.** After Halley the road starts again. Everybody is faster and has two habits, his own and one learnt from somebody else; caught at one, he goes over to the other. The count of matches won in a row is kept.
- Hints: the way in is marked on the floor when she is two points behind, or after a whole point in which his habit was not found.
- Halley at match point: nothing goes past her. Three returned backhands end it, and they are kept between tries.

## The nine

|     | Rival and place                           | New for the hand                                   | How it is shown                     | A casual bot that ignores it, first try |
| --- | ----------------------------------------- | -------------------------------------------------- | ----------------------------------- | --------------------------------------- |
| 1   | Gulp, a village of round huts             | a short one, then smash                            | he swells and belly-flops           | still wins                              |
| 2   | Stilts, a marsh of poles over black water | the side he has just left                          | he runs early                       | still wins: he can be seen running      |
| 3   | Quarry, a stepped quarry                  | aim short or deep at one slab; later the brace     | a white slab comes up and rocks     | 0%                                      |
| 4   | The Twins, two leaning towers             | left, right, then the middle                       | the ladder between them pulls apart | 0%                                      |
| 5   | Madam Eclipse, under a covered sun        | hit the light, not the dark one; run to a shadow   | a bright double with no shadow      | 0%                                      |
| 6   | The Old Champion, an old arena            | against his lean, on a comet that bends            | he leans right over                 | 0%                                      |
| 7   | Low Tide, a drained harbour               | short, then deep, around a hole                    | she only runs sideways              | 0%                                      |
| 8   | Gulp Again, the village on feast night    | name whose habit it is                             | he says so, and does it             | 0%                                      |
| 9   | Halley, loose floor in open space         | where she has just come from, then three backhands | her tail lies there                 | 16 to 20%                               |

## The road, by bots

`npm run bot:halley`. Slow is 0.35 s late and clumsy, casual 0.25 s, good 0.2 s, with help after losing and with what the shelf has sold by then.

|                  | Slow, tries | Slow, within three | Casual, first try | Casual match |
| ---------------- | ----------- | ------------------ | ----------------- | ------------ |
| Gulp             | 1.0         | 100%               | 100%              | 94 s         |
| Stilts           | 1.7         | 100%               | 98%               | 133 s        |
| Quarry           | 1.6         | 100%               | 100%              | 121 s        |
| The Twins        | 2.2         | 100%               | 82%               | 184 s        |
| Madam Eclipse    | 2.3         | 100%               | 88%               | 122 s        |
| The Old Champion | 2.1         | 100%               | 73%               | 129 s        |
| Low Tide         | 2.3         | 100%               | 83%               | 131 s        |
| Gulp Again       | 2.1         | 100%               | 68%               | 131 s        |
| Halley           | 2.8         | 100%               | 38%               | 191 s        |

Tries, first tries and times are from whole roads (slow 40, casual 60); "within three" is from the pass-mark run, with half its 30 seeds. The good player wins nearly everything at the first try.

Whole road, with one in ten below and one in ten above: slow 46 minutes (41 to 51), casual 27 (24 to 30), good 17 (16 to 18). That counts twelve seconds a match for the replay and the shelf.

**The late player** (`LATE`) sees everything half a second late and goes on holding the arrow that brought her there, as the first person to try the game did. Under the old rules it never won the first match; now it always does, at the first try. The second and third match take it 2.7 tries each. A script that presses real keys in a browser, just as late and following only what is drawn on the court, won four first matches out of four at full frame rate (6-4, 6-3, 6-2, 6-4).

The first point is won after 11 seconds by a casual player (nine in ten within 18) and 15 by a slow one (nine in ten within 26, the slowest of 200 needed 35).

## Getting ready

On a first visit the browser has to build every shader, and three.js does that in the middle of a frame: the page used to stand still for nine seconds.

- The title words, Start and a still of the title (`public/halley/title.webp`) are there at once. The still is the first moment of the living title: take it again when anything in that picture changes.
- `Loader` asks for every shader on the side, leaves out of the picture whatever has not got its own yet, and spends only a few milliseconds a frame on things never drawn before. `data-ready` on `main` means that the title is alive.
- While the title or a card is up, the next match gets ready behind it (`prepare`, `rehearse`): everything it needs is drawn once, far below the floor. What can be seen already stays where it is.
- Start pressed too early shows a card with who is next and how far it is, and the match begins by itself. A press on Start before the page's scripts have come is kept and acted on. With the graphics chip free that takes two to three seconds from opening the page. With another program keeping the chip at full load it took 15 to 25, and one frame stood for four to five.
- Bodies share one shader, with their colours handed over; a new colour must not become a new shader.

## Pass marks

`npm run test:halley` checks single rules and takes seconds. `npm run bot:halley` plays the matches and checks these, on 30 seeds a rival.

- The late player wins the first match within two tries at least 90% of the time.

- Hitting away and smashing, without the trick, wins 0% from the third match on, at the first try and after one or two losses (1% against the Old Champion with five things from the shelf); in the second year 0% everywhere.
- NOT MET: a casual player should need 30 to 40 minutes; the bots need 27. The test itself only asks for 25 to 40, on twelve roads.
- Second year, full shelf, casual: 100, 100, 100, 93, 93, 93, 67, 40, 53%. Low Tide takes less than half of a later year's gain (`grows`); with all of it a casual bot won 20 to 35%.

## Next

- One newcomer has played it, before the first match was made over. Bots see tells after a fixed delay; they cannot say whether a tell is noticed.
- The menu entry, icon, README and changelog come at release.
