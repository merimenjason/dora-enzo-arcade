# Block 88

At `/block-88`. A puzzle about neighbours, and a building sim about sound: fourteen families, sixteen flats, and every family is one line of music. Each is busy at one hour of the day, rests at another, and misses something from next door. The player finds out who keeps which hours, works out who suits whom, and the block's song grows as it fills. Desktop, solo. Round A5, 29-12-2026. **State: complete; all seven days, painted.**

```sh
npx tsc lib/block-88-game.ts lib/block-88-people.ts lib/block-88-music.ts lib/block-88-voices.ts lib/block-88-art.ts --target es2022 --module es2022 --moduleResolution bundler --skipLibCheck --strict --outDir .checks
node tests/block-88.mjs [deals]            # rules, deals and music; 60 deals unless told otherwise
node tests/block-88-bot.mjs [blocks] [nofavour]
npm run dev                                # then, in another terminal:
BASE_URL=http://localhost:3000 node tests/e2e/block-88.mjs      # every action, muted. SHOTS=/folder saves pictures, W and H set the size
```

## Files

| Part | File |
| --- | --- |
| Families: what they do and say, what they may want, their evenings and their last night | `lib/block-88-people.ts` |
| Rules: hours, flats, days, lists, trips, the council's favour, deals, the planner, Dora's advice, saves | `lib/block-88-game.ts` |
| The signs for busy and rest hours, for the canvas and the panels | `lib/block-88-signs.ts` |
| Composition: from a block and a bar number to that bar's notes | `lib/block-88-music.ts` |
| Struck and plucked sounds, worked out sample by sample | `lib/block-88-voices.ts` |
| The band: live voices, mix, reverb, the player's clock, rendering to a file | `app/block-88/sound.ts` |
| Loading the paintings, and the acting: which frame a home shows, from the notes it plays | `lib/block-88-art.ts` |
| Where every painted frame sits in its sheet, and where everything stands in each room (written by the packer) | `lib/block-88-atlas.ts` |
| The paintings | `public/block-88/*.webp` |
| The block, sky, weather, lift, lights, camera | `lib/block-88-scene.ts` |
| Markup, input, panels, saving (`block-88-v4`) | `app/block-88/page.tsx`, `ui.ts`, `block-88.css` |

## Playing

**Drag** a family into a flat. Two residents change places; a newcomer sends the old tenant back down to wait. Dragging a family down to the pavement is free. **Click** a family and Enzo asks about their hours again; the only time a click is needed is when a newcomer says "Ask Pak Hamid". Over the first moves a click also turns the name plate yellow and shows "Hold and drag" there.

Keys: arrows, Space to pick up and put down, Esc to let go, E for Enzo, B for the notebook, 1 2 3 for the times of day, S for the council's offer, Enter for good night, M for sound. Gamepad: d-pad or stick, A, B to let go, X for Enzo, Y for the notebook, Start for good night.

**Neighbours** are the flats left, right, above and below. Corners don't count. Two rules make every puzzle:

- A home is **happy** when a neighbour brings what it misses, at an hour when it is awake.
- A **loud** home next to one that rests at that hour starts a **quarrel**. Soft homes wake nobody.

**A day has three times: morning, afternoon and night.** They sit in the left column all the time. Pointing at one shows the whole block at that time: who is known to be busy, and who is known to rest. Every home has two signs: a loudspeaker or a note for its busy hour, and a z for its rest. The colour is the hour, so a loudspeaker beside a z of the same colour is a quarrel. Signs show over newcomers. For a home they lie on the slab beside its name, never over a face: for the home under the pointer and its neighbours, and everywhere while a family is in your hand. The notebook puts everybody on one page, laid out like the block. There are seven things to bring: strings, singing, drumming, cooking, children, clatter and old folks. What a family brings follows from what it is ("Fried rice, and what a clatter"). What it misses is hinted at, by a line that can sensibly be read two ways.

**Everything can be found out before anybody moves.** Newcomers say their hours one after another as they arrive. Some say them straight. From day 2 at least one newcomer a day gives one of them only through somebody else ("Tabla right before Uncle Seng's erhu"), and some send Enzo to a neighbour who knows them. A test works every hour out from those lines alone, for every day of 40 deals. A sign goes up as soon as the hour could be worked out, by anybody, from what has been said. After a night in the block, a home's hours are plain.

No flat says how it would turn out. After the move somebody always answers: a cheer in that family's own words, a shout, the real reason when it is the right neighbour at the wrong hour ("I’d love to hear Mdm Rosnah’s love songs, but at night I’m asleep."), or a dry line about what the neighbour turned out not to be. That last kind is never false.

| Day | Homes | Flats open | New thing |
| --- | --- | --- | --- |
| 1 | 3 | 4, in a square | two who must not touch, and one they both like. Moves are free |
| 2 | 6 | 8 | trips are shown, eight of them, which is plenty; hours to work out; one newcomer is asked for by name, and in about six blocks of seven the three newcomers alone can settle the day; one plain case of the right neighbour at the wrong hour, which Dora explains |
| 3 | 9 | 12 | the lift stops at two floors, and the old folks need those (they carry walking sticks from this day); changing places |
| 4 | 11 | 12 | somebody always asks for a certain neighbour right above or below them, and says why (never before day 4); the council pays for one thing |
| 5 | 12 | 12 | somebody's hours change |
| 6 | 13 | 16 | blackout: two lit windows on every floor, and floor 4 is empty |
| 7 | 14 | 16 | New Year's Eve, then the show |

Each dawn's list is made from the block as it stands. It is never met already, from day 3 the newcomers alone can't meet it, and the planner has found a way in at most six trips. The tests check this after the shortest possible days and after perfect ones. The evening card says what tomorrow brings. If the old folks or the peace can't be managed that day, Dora leaves one of them off, and a list nobody has solved is never handed out. A pipe can burst once in a block at most, and only if nothing else makes a puzzle; it didn't in any deal tested.

**Whoever is unhappy shows it for as long as it is so.** Dots in the corner of the room mean lonely, and an exclamation mark means kept awake. Both come from the state, not from the last move, so they can't linger on a happy home or go missing from a sad one. Only a happy home plays: the others sit and wait in a cool light. The card gives the reason ("Kept awake by Jun Wei.", "Lonely. No old folks next door."). When the list is done and somebody is still unhappy, the list names them, Dora names them, and so does the good-night card. That doesn't stop anybody from ending the day.

**Trips** are what the planner needs, plus 2, and never fewer than 8 on day 2. When they run out, sleep on it: the list stays, and there are two more trips for each night slept. From the second night Dora also takes something off the list, and from the third she stops asking for peace. Nobody can get stuck.

**Dora's advice** comes from `advice(state)`. A test plays 40 blocks badly and checks every moment: never empty, always about something on the list that isn't done, and never a want that is already met.

**Evenings.** A home that finds its neighbour doesn't change that day. It changes that evening, in a short scene, and stays changed. Up to three homes have a scene each night, and nobody's is skipped, only kept for later. Every family has a first evening for each thing it might miss, a later one if that neighbour is still there and another if they have moved away, told with the neighbour's name, their sound, the hour, and the wall, floor or ceiling between them. Every good pair has a named duet. In the tests about 12 homes a block have an evening and 5 have two. On a first evening the neighbour comes round to the flat with something in their hands. From then on the home has a keepsake and different lines, and it plays in warm light for as long as it has a neighbour it longs for.

The Tan sisters are three until their evening: the eldest is painted apart, and comes in at the end of it. So does the Rahmats' third drummer.

**The screen.** Everything there is to read is in one column on the left. The camera stands as close as the open floors allow beside it, so the animals are larger while the building is small, and it steps back when floor 3 or 4 opens. The evening and the show use the whole screen. One voice speaks at a time. A bubble goes into a free place: an empty flat above, beside or below whoever speaks, or the pavement beside the last newcomer. It never lies on a name, a flat number or anybody's hours; the scene lists where those are in `labels`, frame by frame. Without a free place the words go into the family's card on the left. Pointing at somebody else ends them. The browser test has everybody speak in many states from 24 blocks and checks each bubble, each mood and each name on the list. A new day ignores the pointer until it moves, so Dora is there at dawn instead of an old card. When the card about a family needs the room, Dora's words give way, then the settings; with a family in your hand only the list and the card stay. The browser test holds a newcomer over every open flat on days 2 to 7, and checks that the card fits and that no name lies on its own signs.

**New Year's Eve** lights the block one home at a time. The camera stops at each for one bar (2.7 seconds), with one line about how that family is, depending on who lives beside them. Then the whole block plays. The end card says what became of three of them. The browser test times the show by the wall clock.

**The council** pays for one thing, once, from day 4: thick carpets (noise can't go through floors, only walls) or the lift (it stops everywhere). There is no money. In 24 blocks the carpets were the better choice in 7, the lift in 4, and it made no difference in the rest; one of them saved a trip in 11.

**The blackout** lasts all of day 6. Only happy homes have light. When every floor has its two, the homes without go next door with a candle. The power comes back floor by floor after the last evening story.

**Another block** deals a new one from a seed: 14 of the 16 families, their hours, clues and wants, whose hours change, the lift's floors, the town and the paint. Seed 0 always comes first; its families and wants are chosen by hand. A deal is only used if everybody can be happy at once, and if every day from day 2 has a layout that works. Any layout can be reached by moving people, so no deal can trap a player.

`window.__block88()` gives the running game, with `manual`, `step(n)`, `start(seed)`, `put(state)` for another block, `tell(who, text)`, `said` (with `card` when the words are in the card) and `render(state, bars, options)`.

## The paintings

70 Codex images, all made from the style frame. Sources, prompts and the cutting scripts are outside the repository, in `arcade-protos/five/block-88-art`. The rooms, building, skies, things and keepsakes come from the first 30. The 40 in `move/` are the people: two sheets of 20 frames a family, and three each for Dora and Enzo between them and the retakes. `cut.py` takes the frames out, `build.py` slides each onto the first of its action by the feet, `judge2.py` measures what is left over, `play.py` plays them back in their room, and `pack3.py` writes `public/block-88` and the atlas.

Every family has 40 frames: playing 6, waiting 4, happy 4, cross 4, hearing something it likes 2, walking 6, resting 3, visiting 3, carried 3, and 5 pictures of the evening that changes its life.

**Playing is timed by the score.** `Player.next(who, now)` looks up when a home's next note falls, and `beat(ago, gap, who)` lays the six frames between the last note and that one: the stroke on the note, the follow-through after it, and the hand going up just before the next. It works the same with the sound off or never started. The browser test steps through 40 seconds and checks each note. The other actions are loops of held frames in `lib/block-88-art.ts`. Only sleep still swells in code.

`Art.load` fetches what today needs first: the building, the sky, Dora, Enzo and everybody who lives or waits here. The rest arrive while the title is up, and their windows light one by one. All the art is about 12 MB, and about 5 of it comes before the first day. From the development server, at 8 megabits a second, play could begin after 12 seconds and everything was in after 19.

The building is one painting with sixteen openings; the rooms are drawn behind it, and the tint of the hour is laid over it. There are five empty flats and six with wet paint. Four skies (dawn, day, night, storm) fade into each other.

The canvas stops at 4.6 million pixels, because the paintings are 1536 across and a sharper canvas shows nothing more. Without that limit a full block ran at 13 frames a second at 1920×1080 on a double-density screen. With it, and with hidden skies left out, it holds 60 there and at 1280×800 and 1512×982, by night and in the storm. The whole show at 1920×1080 on a double-density screen ran 2,994 frames, none over 17 ms.

## The music

D major, 88 beats a minute, light swing, 32 bars. `score(song, bar)` is pure: the sound, the picture and the tests read the same notes. The song grows in steps with the number of homes.

| Homes | What arrives |
| --- | --- |
| 1 to 3 | one or two voices, with room between them |
| 4 to 6 | bass |
| 7 to 9 | drums |
| 10 to 12 | hummed inner parts, and a quiet middle |
| 13 and 14 | the big tune, first in two voices, then all together in the last eight bars |

A happy pair adds its own call and answer; other homes thin out for it. A quarrel is a written joke, off the beat and out of tune. In calm blocks no note rubs a semitone against another and none is out of key; the tests check this.

Measured in round A2 on 29-12-2026, on 32-bar renders of the first block as it was then. The parts haven't changed since; only the show brings the homes in differently, one a bar, with the big tune from the eleventh:

| Homes | Voices a bar | Lowest to highest note (MIDI) | Loudness (LUFS) | Energy at 60 to 150 Hz | Energy at 150 to 400 Hz |
| --- | --- | --- | --- | --- | --- |
| 3 | 1.3 | 57 to 83 | -28.0 | 0% | 9% |
| 7 | 7.1 | 38 to 88 | -23.4 | 29% | 20% |
| 12 | 9.3 | 38 to 97 | -19.6 | 24% | 37% |
| 14 | 10.5 | 38 to 97 | -16.3 | 17% | 37% |

The show was measured again in round A4, because the first block’s people sit differently now: -16.3 LUFS, peak -3.6 dBFS.

In the full block the quiet middle drops to 5 voices a bar and is 8 to 9 dB below the finish, which has 14. Levels were set by measuring; nobody has set them by ear.

## Bots, 29-12-2026

100 blocks each, with the council's favour in use. A quarter of them are the first block, read by a different player each time. "In time" means inside the trips the day started with. The **careful** player asks everybody, works the hours out from the answers and plans the day before moving anyone. It first reads about a quarter of the wants the other sensible way. The **person** thinks only one step ahead, and overlooks one rest hour in five until it has caused a quarrel. The **tagger** only matches what one home brings to what another misses, and never thinks about hours. **Chance** places at random. Each day, the last three start from where the careful player left the block.

| Day | Trips needed | Trips given | Careful, in time | Person, in time | Person, left over when in time | Days the person starts a quarrel | Tagger, in time | Chance |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 3.0 | free | 100% | 100% |  | 6% | 100% | 100% |
| 2 | 3.1 | 8.0 | 100% | 98% | 3 or more | 29% | 35% | 16% |
| 3 | 4.7 | 6.7 | 100% | 89% | 0 to 2 | 42% | 16% | 0% |
| 4 | 4.6 | 6.6 | 98% | 57% | 0 to 2 | 74% | 7% | 0% |
| 5 | 3.4 | 5.4 | 99% | 64% | 0 to 2 | 59% | 4% | 1% |
| 6 | 2.2 | 4.2 | 100% | 97% | 0 to 2 | 38% | 60% | 2% |
| 7 | 3.2 | 5.2 | 96% | 71% | 0 to 2 | 41% | 8% | 0% |

A day not done in time ends with a night's sleep. 400 deals were also swept twice, once with the fewest moves and once with everybody made as happy as possible every night: every day could be done, and none began done.

A dawn is usually worked out in under a twentieth of a second. About one in 130 takes over 0.6 seconds, while the planner looks for a list that can be done.

The careful bot reached the show in all 100, and in all 60 blocks played without the favour. Bots don't get bored or confused, so these numbers say the days are fair, not that they are fun.
