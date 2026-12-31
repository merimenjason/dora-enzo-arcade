# Halley's Backhand

Route `/halleys-backhand`. Game 153 in the arcade menu, added on 31-12-2026.

A sport played on the moon with a comet that somebody caught. Every hit makes it hotter, faster and worth more. Nine rivals, each with a habit that leaves one shot open; Halley, whose backhand nobody has returned, is the last.

## Files

- `lib/halley-rivals.ts`: the nine rivals, what each has learnt a year later, and the shelf. Data only.
- `lib/halley-state.ts` (numbers, state, help and habits in force), `halley-shots.ts` (aim, flight, what each habit makes of a shot), `halley-game.ts` (one tick, points, and the door to the other two). 60 ticks a second, seeded, plain-data state: a copy plays on by itself, which is how the replay works.
- `lib/halley-bot.ts`: players made of code. They act on what is drawn, late; they never read where the comet will really land.
- `lib/halley-save.ts`: the save (`halleys-backhand-1`).
- `lib/halley-clay.ts`: what everything is made of (see below).
- `lib/halley-kit.ts` (how a place is built), `halley-places.ts` (the nine: shapes, light, floor, seats).
- `lib/halley-scene.ts` (comet, light, camera, the face panel, the last point), `halley-court.ts` (floor, crowd, chair, sky), `halley-actors.ts` (how everybody moves, and every ending), `halley-chin.ts` (how Dora and Enzo are posed), `halley-fire.ts` (which point fires which piece of a place), `halley-tail.ts` (the comet's tail), `halley-title.ts` (the loop behind the title), `halley-fx.ts` (sparks, dust, blast).
- The sculpted bodies (see "Bodies"): `lib/halley-model.ts` (fetches a skin, its bones and its picture; springs; feet), `halley-coat.ts` (what the skin looks like: raw, glaze, crackle, eyes, mouth), `halley-body.ts` (what the rivals share), one file a rival (`halley-toad.ts` Gulp and Gulp Again, `-heron`, `-armadillo`, `-mice`, `-moth`, `-tortoise`, `-crab`, `-fox`), `halley-bodies.ts` (which rival is made by which), `halley-plume.ts` (the chinchillas' tail), `halley-figures.ts` (`Pose`, and clay for small things such as a ladder). Files in `public/art/halley/`; how they were made in `art/halley/README.md`.
- `lib/halley-load.ts`: gets the picture ready without ever holding up the page (see "Getting ready").
- `lib/halley-sound.ts` (instruments and calls), `halley-tunes.ts` (nine tunes, data), `app/halleys-backhand/`, `public/halley/` (tiles and clay for the cards, 0.5 MB).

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
- `shelf.webp` and `clay.webp` were painted with the Codex image tool. `rivals.webp` (nine fired over nine raw) and Enzo's tile on the shelf are the game's own bodies set into clay: make them again (`art/halley/tiles.mjs`, `tiles.py`) when a body changes.

## Bodies

- One skin, one picture and up to 32 bones each: about 12,000 to 15,000 corners, 0.2 to 0.3 MB. The Twins are one skin in two colourings; Gulp Again is Gulp, taller and thinner, in plum and gold.
- **Nothing is a clip.** A rival is a table (`Poses`): how far each joint goes for each thing that can happen to him (`Pose`: swollen, flopped, hit, dazzled, thrown, glad, sad ...). `Body` adds the tables up, runs a blow from the hips through the spine to the hand (`blow`), and lets ears, tails, manes and antennae come after on springs. Those who hold a racket have a backhand of their own (`cockB`, `thruB`); the others mirror.
- Feet are planted by stride, not by time: a foot that stands does not slide (`Feet`).
- Turns: spine x+ bends forwards; the left arm's z+ lifts it out and up, x- brings it forwards. `.L` is his own left, +x.
- **Raw and fired.** Raw, the picture is washed out to clay (`tone` evens out how light they are at match distance); fired, his own colours under crackle and gloss. `light` is a little light of his own, for the two who stand against the dark.
- **Eyes.** Dora's, Enzo's and Gulp's eyeballs are cut into the picture's alpha; the others' are ovals that the coat draws, so lids can close and pupils can follow the comet. The mouth is drawn too: `mouth` in each rival's look.
- **The crowd** is one small creature of 1300 triangles, drawn up to 520 times (`people` in `halley-court.ts`): each has his own size, girth, turn and tilt, and pumps his arms in his own time, higher as the comet heats. Every seat needs something under it: `terrace` builds the steps for `rows`.
- **Loading.** Before Start: Dora, Enzo and the rival who comes next. Once the title is up and idle, and while a match is played: the one after him and the front row (`ahead`). Whoever comes late to the front row is drawn once out of sight and sits down between two points (`usher`). With WebGL 2 the driver finishes a shader only at its first draw, so nothing new shows until all that were asked for are made, and then one at a time, each when the graphics chip is through with the last (`Loader`): slower, but the page never stands still. While nobody waits at most three shaders are under way at once (`lane`): what the browser itself paints stands in line behind them, and with thirty ahead of it a press of Start froze for half a second. The card that waits for a match is painted once, too faint to see, while the title comes up; its own small shader would otherwise stand in line behind the game's.
- `tests/halley-models.mjs`: every bone holds skin, every state moves the parts it should, no two states look alike, the bat is in a paw, standing feet stand.

## The rules in short

- Arrows run until she is within reach of the ring (`GRAB`, 2 m; less in the dark). From there she takes the last steps herself (`p.set`, `take`) and the arrows only aim until the hit: nothing walks her out. A new press that leads away from a ring close by (`NEAR`, 3.4 m) is an aim as well, however early it comes (`arrows`). The same after Space for a smash, a dive or a brace. A new comet lets her go. An arrow still held from aiming cannot pull her away from the middle straight after the hit (`mute`).
- **The aim mark** on his side is where this shot will come down: `shot()` works it out for the mark and for the hit alike, so it is never wrong. A tap or a hold puts it there and it stays until the hit (`p.aim`, `put`): Left and Right choose the side, Down makes it short, and Up is the way back to the middle, deep (a side held with Up stays). It is gold where he is weak, while hints are on. A loose slab of Quarry's is a painted target, and the mark snaps to it.
- Hitting is by itself when she stands in the ring; the middle of the ring is gold. Somebody who only just gets there still sends back a plain one, and whoever can be seen to touch the ring hits (`touches`). Space smashes a high ball, dives for a far one and braces for a heavy one. Escape pauses.
- **The dive.** Every ball can be reached on foot by somebody who starts within 0.48 s (`START_SLOW`); one that cannot is marked at the moment of his hit (`far`), with at least 0.8 s to go: the ring turns orange and runs round, and SPACE DIVE stands by her. Quick legs may still make it, and the ring turns white again. A ball she could have run to and did not turns orange on the way as well, but no key is asked for with less than 0.7 s to go. After Space the rest is hers: she runs, throws herself and lies with the bat up until the comet comes. The second match teaches it once, with a ball that waits for Space and costs nothing (`teach`). After a dive, or after a smash that came back, the next ball is always one she can run to (`rest`): never dive after dive. Without the boots a dive goes back softly to the middle. **Spring Boots:** every dive that was asked for, and the first in a point that was not, comes back hard, where the arrow points. Hopping to every ball does not, and the page says so (`rash`).
- **A prompt is a promise.** `asks()` in the rules works out what Space is worth just now: as long as SPACE dive, smash, pan or brace is on the screen, a press gets the comet back, from wherever she stands. When her legs or a dive no longer get there the prompt goes. The page shows nothing else, and the tests press at the first and the last moment of every prompt.
- **Every press of Space in a rally has an answer** (`press`): it sets something off, or two words say why not (`word`: TOO LATE, TOO EARLY, TOO LOW TO SMASH ...).
- **Two quick taps** are a side and a depth, also when she gets to the ring between them (`tap`, `since`). An arrow still held 0.15 s after she stands in the ring is an aim and stays. Where a serve goes can be tapped before it.
- Every hit heats the comet: bigger, faster, worth more. From 18 (`BURST`) it is too hot. On a rival it bursts in a point where he has been undone; on Dora only if she misses it. Balls that hot are never ones to dive for, and the first two in a point can always be run to; each one after that comes quicker (`hot`), so no rally goes on for ever. Over the last ten the number goes from white to yellow and the comet beats faster; it is red only when the next hit or the next miss makes it burst (`limit()`), and the page says so.
- First to six points; seven from the fifth match on.
- **The first match teaches**, one thing at a time, by doing: run to the ring, aim, a short one, smash. The page counts what has been done (`teach`), and draws the keys where they count. Until her first point a miss costs nothing: the comet bounces on and the point goes on (`lesson`, `b2`). After 20 seconds without a point Gulp slows down little by little (`tired`), and nothing says so. A flop leaves him no last-ditch save (`flat`). In this match alone a short one makes him flop every time, unless he has just been caught and stands at the net on purpose; he places less wide, and heat quickens the comet less (`paceOf`).
- **The gate.** From the third match on a rival gets to everything that is not smashed, unless his own habit has just been used against him (`gated`, `undo` in `seen`). Either the point is hers at once or he only just sends it up high, and then he is **out of it until her next one has come down** (`out`): on the floor, dizzy. That smash wins, wherever it goes. Only a save that stands beside his name stops it, and then he is still down and the one after wins. A soft one instead of a smash lets him get up.
- Guessing his covered side is punished with a big fast one. No side is the right answer three times running (`swap`).
- **Last-ditch saves.** As the match goes on he gets one or two a point (`guts` in the rivals table). They stand beside his name as shields before the point begins, and one goes out with each save. A save costs him: what comes back is slow, high and near her, and he is down, so the next smash wins, whatever is left on the board. However a point is won, every shield still lit goes out in sight with it (SAVES GONE!, event `gone`): none is ever lit over a lost point. The rule is said once, after the first save. Early points have none, so rallies grow.
- A smash that comes back for any other reason says what to do next time (`why`): right at him, too soft, or only her backhand is left.
- **The brace.** The button is wanted from 0.8 s before the hit (`BRACE`). For the first five the ring always has its words: RUN, WAIT, then SPACE. The first heavy one of the road runs slowly and costs nothing.
- **Enzo in the fourth match.** Before the first serve her part of the floor lights up and then his (`intro`, 2.4 s; a press on Space is kept until then). His rings are yellow with his face in them, hers are white. The first ball of the match is always hers and comes down far from him. He waits beside the floor, in front of nothing (hired in other matches he stands there too), takes nothing towards her pattern of left and right, and hits into the opening when there is one.
- **Pay** (`PAYS`). A point won pays a third of its number at once, the rest comes with the match, and there is a prize on top: leaving the gift below aside, a win always pays at least half as much again as the best possible defeat. A point lost pays nothing. A match won without losing a point pays at least `clean`, which is what a long and close one comes to on average; every point lost takes a share of that off. One very long match can still pay more: its number was bigger.
- The same shot three times running is read and comes back harder (from match two). Wild smashes and digs cost more each time in a point.
- **Help after losing.** Each match lost in a row, up to two, paints the place to hit on his floor like the target in the third match, keeps the opening there for longer, and takes a save off the board (`show`). From the second on he slows down and slips as well (`ease`). The first defeat by a new rival also pays whatever is missing for the cheapest thing on the shelf (`gift`), so the second try has something new in it.
- **Heron call.** Once a point, Space from 0.35 s after her hit (before that it is a late press for the last one): SHOW ME! What he will leave open is settled at that moment (`reveal`, `promise`, `sign`) and lights up green on his floor until she has hit his next one, which is never too quick to see, never Enzo's and never one to dive for. A shot there always opens him. If he goes down in between he still owes it. When there is nothing to show (he is falling already, or only the backhand counts) the call is not used up, and words say so. **Big pan.** Once a point, Space as it lands: a hard drive that breaks one of his saves, or knocks him back when he has none. **Furnace bat.** His habit used on a comet of 5 or more burns through a save.
- No habit is shown with less than half a second to see it in before her feet set (`SEE`). Each has a pose, a sound and a mark on the floor.
- **The second year.** After Halley the road starts again. Everybody is faster and has two habits, his own and one learnt from somebody else; caught at one, he goes over to the other. The count of matches won in a row is kept.
- Hints: the way in is marked on the floor when she is two points behind, or after a whole point in which his habit was not found.
- `?match=4` (1 to 9) begins at that match with what a player usually has by then (`startAt`, `HAVE`, `PURSE`), for testers. It saves as usual, and never takes anything from a save that is further on.
- Halley at match point: nothing goes past her. Three returned backhands end it. So there is no pale patch then and no save on the board; Halley says what counts, the page counts ONE! TWO! THREE!, and Enzo comes and winds up beside her.
- **Halley's pale patch** is the side she has just left, and no more than that side: whatever lands on it opens her. SHE LEFT THIS SIDE! is said on her first two and after every point lost.
- **In the dark** the ring is full for the last half second (`ringOf`), and there from the start for one that takes a dive. The shadow on the floor runs straight to it.
- **Low Tide's hole:** the aim mark turns red when the shot would go down it (`sink`).

## The nine

|     | Rival and place                           | New for the hand                                   | How it is shown                     | A casual bot that ignores it, first try |
| --- | ----------------------------------------- | -------------------------------------------------- | ----------------------------------- | --------------------------------------- |
| 1   | Gulp, a village of round huts             | a short one, then smash                            | he swells and belly-flops           | still wins                              |
| 2   | Stilts, a marsh of poles over black water | the side he has just left                          | he runs early                       | still wins: he can be seen running      |
| 3   | Quarry, a stepped quarry                  | aim short or deep at one slab; later the brace     | a white slab comes up and rocks     | wins, but needs 346 s instead of 99     |
| 4   | The Twins, two leaning towers             | left, right, then the middle                       | the ladder between them pulls apart | 10%                                     |
| 5   | Madam Eclipse, under a covered sun        | hit the light, not the dark one; run to a shadow   | a bright double with no shadow      | 0%                                      |
| 6   | The Old Champion, an old arena            | against his lean, on a comet that bends            | he leans right over                 | 20%                                     |
| 7   | Low Tide, a drained harbour               | short, then deep, around a hole                    | she only runs sideways              | 7%                                      |
| 8   | Gulp Again, the village on feast night    | name whose habit it is                             | he says so, and does it             | 3%                                      |
| 9   | Halley, loose floor in open space         | where she has just come from, then three backhands | her tail lies there                 | 10%                                     |

### The openings, match by match

One sentence holds for all of them: whoever has used his habit wins the point with the next smash. Measured with the sofa bot, 20 matches each: from the second match on not one smash was sent back by a rival, only stopped by saves on the board.

|     | Habit                                              | Opening                      | How long it stays open                                                               | Finishing shot                                                          | What says "now"                                                  |
| --- | -------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 4   | each twin runs to his side, the ladder pulls apart | the middle                   | about 3 s after left and right; twice as long after a defeat, and for good after two | any smash; the high ball hangs about 1.9 s                              | THE LADDER IS BROKEN! SMASH!, two halves of a ladder, dizzy eyes |
| 5   | a bright double stands where she is not            | the side with the light      | that one ball, at least half a second before the hit                                 | any smash; about 1.9 s                                                  | SHE SEES NOTHING! SMASH!, on the floor, dizzy                    |
| 6   | he leans right over to one side                    | the other side               | that one ball                                                                        | any smash; about 2 s                                                    | HE FELL OVER! SMASH!, on his back                                |
| 7   | she only runs sideways                             | short to a corner, then deep | from the short one until she has walked back                                         | any smash; about 1.9 s                                                  | SHE IS STUCK! SMASH!, flat, dizzy                                |
| 8   | he borrows a habit for each point and says whose   | the opening of that rival    | as with that rival                                                                   | any smash; about 1.8 s                                                  | the words of the borrowed habit, belly on the floor, dizzy       |
| 9   | she sweeps across; now and then she does not       | where she has just come from | that one ball                                                                        | any smash; about 1.6 s. At match point three returned backhands instead | LEGS IN A KNOT! SMASH!, on the floor, dizzy                      |

At Halley's match point the sentence does not hold: only the three backhands end it, no smash does. Beside the words there is SPACE smash under Dora, and stars circle over whoever is down.

## The road, by bots

`npm run bot:halley`. Slow is 0.35 s late and clumsy; sofa (`person`) is 0.35 s late, often sets off late and reads a habit two times in five; casual is 0.25 s late, good 0.2 s.

Somebody on a sofa. The first three columns are 400 matches a cell from the fourth match on and 120 before it, with a fixed set of things from the shelf (`HAVE`), and are what the pass mark looks at. The last one, measured before the prompts and the call were made over, is 120 whole roads, where everybody buys as the coins come in, so many reach Halley with the whole shelf.

|                  | First try | Second try | Third try | First try, on a whole road |
| ---------------- | --------- | ---------- | --------- | -------------------------- |
| Gulp             | 100%      | 100%       | 100%      | 100%                       |
| Stilts           | 100%      | 100%       | 100%      | 100%                       |
| Quarry           | 100%      | 100%       | 100%      | 100%                       |
| The Twins        | 80%       | 88%        | 100%      | 80%                        |
| Madam Eclipse    | 65%       | 100%       | 100%      | 75%                        |
| The Old Champion | 77%       | 97%        | 100%      | 68%                        |
| Low Tide         | 77%       | 87%        | 100%      | 68%                        |
| Gulp Again       | 64%       | 78%        | 99%       | 65%                        |
| Halley           | 46%       | 78%        | 95%       | 56%                        |

Whole road (measured then as well), with one in ten below and one in ten above: slow 40 minutes (34 to 46, 20 roads), sofa 33 (27 to 39, 30 roads), casual 21 (19 to 24, 40 roads), good 16 (15 to 17, 20 roads). That counts twelve seconds a match for the replay and the shelf. The slow bot needs 1.0 to 1.6 tries up to the seventh match, then 2.3 and 2.3.

**The late player** (`LATE`) sees everything half a second late and goes on holding the arrow that brought her there, as the first person to try the game did. It wins the first match within two tries at least 90% of the time.

## Getting ready

On a first visit the browser has to build every shader, and three.js does that in the middle of a frame: the page used to stand still for nine seconds.

- The title words, Start and a still of the title (`public/halley/title.webp`) are there at once. The still is the first moment of the living title: take it again when anything in that picture changes.
- `Loader` asks for every shader on the side, leaves out of the picture whatever has not got its own yet, and spends only a few milliseconds a frame on things never drawn before. `data-ready` on `main` means that the title is alive.
- While the title or a card is up, the next match gets ready behind it (`prepare`, `rehearse`): everything it needs is drawn once, far below the floor. What can be seen already stays where it is.
- Start pressed too early shows a card with who is next and how far it is, and the match begins by itself. A press on Start before the page's scripts have come is kept and acted on. With the graphics chip free that takes two to three seconds from opening the page. With another program keeping the chip at full load it took 15 to 25, and one frame stood for four to five.
- Bodies share one shader, with their colours handed over; a new colour must not become a new shader. The same goes for the sculpted coats: numbers are `uniform`, not written in.

## Pass marks

`npm run test:halley` checks single rules and takes seconds. `npm run bot:halley` plays the matches and checks these, on 30 seeds a rival.

- The late player wins the first match within two tries at least 90% of the time.

- Hitting away and smashing, without the trick, wins less than 40% from the fourth match on, and less than 35% after one defeat. After two defeats anybody may win who can hit a comet. In the third match the loose slab is hit by chance sooner or later, so there it only has to take more than twice as long.
- The sofa bot: matches 1 to 3 at least 90% at the first try, 4 to 8 between 50 and 80%, Halley 35 to 50%, no match more than 20 points below the one before, every match within three tries in 95% of the runs. `--assert=sofa --n=120`; with fewer matches the marks are widened by what chance does.
- The whole road: casual 20 to 40 minutes, sofa 25 to 45. The sofa bot needed 44 before, most of it in lost matches.
- Second year, full shelf: good at least 75%, casual at least 15% (measured 87 to 100%), without the trick less than 50%, except where a loose slab is one of the two habits (Quarry, the Old Champion).

- Prompts: at every rival, six heats, six kinds of comet and nine places, a press at the first moment, the last and three ticks after it always sends the comet back.

## Next

- One newcomer has played it, before the first match was made over. Bots see tells after a fixed delay; they cannot say whether a tell is noticed.
