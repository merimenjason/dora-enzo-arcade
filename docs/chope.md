# Chope!

Built 02-12-2026. Route `/chope`. A turn-based puzzle: put tissue packets on hawker-centre stools before the strangers sit there.

## Rules

- Each turn you put one packet on one empty stool. Then the next stranger in the queue walks in and sits. (On stage 16, two.)
- Where they will sit is always shown as a ghost, marked "N sits next"; stage 1 says in one line that the next stranger sits down at once. Hover a stool and the ghost, the later numbers and the diners' faces update as if you had choped it. The checklist and its counts only ever count packets really put down (a hovered one is drawn faint and never counted); Restart drops the hover. The engine uses one function, `resolve`, for both the preview and the real turn.
- The group sits only on choped seats. A need ticks only once it is settled (the whole group's packets are down and nothing can undo it); before that its box is half green. A face, once on a packet, stays there.
- The moment every need is ticked, Enzo walks in and the stage is won. If the packets or the stools run out first it is lost, the card lists everything still missing, and you can take back one packet or start over.
- Touching means beside, or straight across, at the same table.
- Undo has no limit. Hint asks a solver for a three-star line, then for any win, and otherwise says how many packets to take back. With the ring it gives one short reason: it pushes the next stranger, one of us sits there at the end, or it is a spare packet so the room moves on. The grey "Two just as good? The one nearer the door." shows only while a waiting stranger's choice is really a tie (`tied`). A packet on a taped stool once the kid has one is allowed but explained on the spot, since strangers never sit there anyway. The search is a generator; the page gives it 7 ms slices.

| Who | Habit (all ties: the one nearer the door) |
|---|---|
| Office otter | nearest the door |
| Lizard uncle | nearest the fan |
| Pangolin auntie | straight across from a stranger |
| School-kid myna | the table with the most strangers |
| Rooster | nearest the door, leaves after two turns |

Nearest is straight-line distance, from the middle of the doorway (or the fan). Point at the stranger, their card or the door and lines with lengths show the three best stools. After every packet the solver checks quietly whether the stage can still be won; if not, Enzo says so and Undo lights up. Strangers avoid wobbly stools. A packet at a robot's table (orange line) is cleared at the end of the second turn after it, unless that turn's packet finishes the lunch; it shows no face (none of us is promised that stool) and its later number tag stands beside the "robot in N" label. The moving fan rolls after every turn, and Ah Ma is judged where it has rolled to; the hover shows that spot.

Stars: one for seating everyone, one for doing it in the fewest packets there are (`par`, one to three fewer than you hold), one for seating someone by the ice kacang (`treat`). Both can be had in one go, but not by every win.

## Stages

Four at each of Maxwell, Tiong Bahru, Old Airport Road and Lau Pa Sat. In order, what each one adds: otters, a group of three, lizard uncle, Ah Ma in the breeze, pangolin auntie, the drain, mynas, roosters, the robot, wobbly stools, Ah Gong facing Ah Ma, the moving fan, the shopping, colleagues, a quiet lunch, and two strangers a turn.

`node scripts/chope-levels.mjs` regenerates `lib/chope-levels.ts` by a seeded search (half an hour or more). From stage 3 a room is kept only when:

- every winning line, of any length, uses the stage's new rule (`USE` and `unused` in `scripts/chope-bots.mjs`, an exhaustive search);
- "take the ghost's stool and fill beside it" wins in the fewest packets only on the stages in `STEAL_OK`, never two in a row;
- the recipe (`recipe`: emptiest table that ticks, special seat first, then its neighbours) loses at least 39 times in 40 (stage 3: half the time);
- ghost-reading players who win get all three stars at most 85% of the time (exceptions below the table);
- with the new rule switched off, the winning first packets differ and at most a third of the twin's winning lines still win;
- at most half the first packets can still win, random play almost never does, and reading the tags gets there in a few tries.

A room that fails late is nudged (one stranger moved or changed) rather than thrown away.

Kinds: steal (take the ghost's stool first, fill beside it), late (a push, but not first), fill (no push), shove (a spare packet pushes someone), wait (a spare packet kills time), reuse (our stool was a rooster's). At most 400 shortest wins are counted.

| Stage | Shortest win | Packets | Kinds of shortest win | Won by stealing | Ordinary wins with three stars | Every win uses the rule | Wins without the rule that still win |
|---|---|---|---|---|---|---|---|
| 1 Two for lunch | fill | 2 of 4 | fill 11, late 1, steal 1 | 8% | 48% | n/a | n/a |
| 2 Room for Ah Ma | late | 3 of 5 | late 10 | never | 38% | yes, searched to the end | n/a |
| 3 Uncle likes a breeze | steal | 3 of 6 | steal 3 | 100% | 61% | yes, searched to the end | none |
| 4 A cool spot | late | 3 of 5 | late 2 | never | 93% | yes, it is on the list | 8% |
| 5 Auntie wants a chat | steal | 3 of 5 | steal 2 | 100% | 85% | yes, searched to the end | none |
| 6 Mind the drain | late | 4 of 6 | late 4 | never | 95% | yes, it is on the list | 7% |
| 7 Mynas love a crowd | late | 3 of 6 | late 4, steal 2 | 33% | 46% | yes, searched to the end | 25% |
| 8 Eat and run | reuse | 5 of 7 | reuse 189, shove 43 | never | 64% | yes, searched to the end | none |
| 9 Robot on duty | shove | 5 of 6 | shove 12 | never | 89% | yes, searched to the end: every shortest win has the robot clear a packet | none: switched off, the room cannot be won |
| 10 The wobbly stool | late | 4 of 7 | late 22 | never | 78% | yes, searched to the end | 5% |
| 11 Face to face | late | 4 of 6 | late 6, steal 2 | 25% | 11% | yes, it is on the list | 25% |
| 12 The fan goes round | late | 3 of 5 | late 8 | never | 0% | yes, searched to the end | none |
| 13 Where do the bags go? | steal | 4 of 6 | steal 6 | 100% | 76% | yes, it is on the list | 0% |
| 14 Enzo’s colleagues | reuse | 5 of 7 | reuse 14 | never | 0% | yes, it is on the list | 0% |
| 15 A quiet corner | shove | 4 of 5 | shove 6 | never | 0% | yes, it is on the list | 5% |
| 16 Lunch rush | late | 4 of 6 | late 32 | never | 20% | yes, searched to the end | 0% |

Steal wins some shortest lines only on odd stages (STEAL_OK), never on two in a row. The robot's stage now needs the robot: every one of its 12 shortest wins (five packets) starts on the robot stool where the first otter's ghost stands, which pushes him off it; the robot clears that packet at the end of the third turn, just in time for the second otter (number 4) to take the stool nearest the door instead of one at our table. Switched off, the packet stays put and no line of any length wins (tests/chope.mjs solves both and compares). A room like that needs a decoy packet plus a stranger three turns later, so the shortest win is at least five packets; the stage brings the kid along so that the five are four of us and the decoy. It is harder to read than the old room: one first packet of eleven keeps it winnable, the one-packet tag reader clears it about 3% of the time (old room 84%) and the two-packet reader about 90% (old 80%); the obvious first-timer move, filling the middle table, is lost at once and Enzo says so. It was found by a search that put this gate first and then `judge`; scripts/chope-levels.mjs now carries the gate (switched off, the robot's room must take more packets or none) and no let-off from the rule-off gate, and pins the stage as recorded (PINNED) since a fresh search rarely finds such a room. `node scripts/chope-levels.mjs check` judges every recorded stage as it is and passes all of them. Stages 4, 6, 9 and 11 allow 95% three-star wins and 6 and 11 allow half the twin's wins, because the search found nothing under the usual limits. The stages were kept from several runs of the search with slightly different limits, so one fresh run finds other rooms; tests/chope.mjs holds whatever is in the file to these limits.

Round one's rules that could not pass were dropped: early birds, the long table, two doors, the finale, and the comfort star.

## Files

- `lib/chope-game.ts` rules, solver, hint, save. No DOM. `lib/chope-levels.ts` stages, generated; `best` is a three-star line.
- `lib/chope-scene.ts` drawing only. The group's seated paintings sit flat (bottom and feet on the frame's edge) where the strangers perch with their legs hanging, so at a stool the group is drawn at `SIT_K` with its base on the cushion (`SIT_Y`); the e2e test holds each of us to a seated frame, our own stool and no taller than the strangers. `lib/chope-art.ts` frame boxes, written by the art script.
- `scripts/chope-bots.mjs` the bots, shared by the generator and the tests.
- `app/chope/` page, style, sound.
- `docs/chope-art/` the Codex prompts and the runner. `scripts/chope-art.py <folder of paintings>` keys, cuts and packs them into `public/art/chope/`. A repaint in the folder (doraC, enzoC, kidC, room1...) takes over from the first painting.
- Save key `chope-v3`.

## Tests

- `tests/chope.mjs` rules, determinism, preview equals outcome, every winning line uses the new rule, no two steal-and-fill stages in a row, stars are not automatic, faces and ticks never change back, hint slices, locks, saves, frames.
- `tests/chope-bot.mjs` recipe, reader and random players against thresholds (`--quick` for fewer goes).
- `tests/e2e/chope.mjs` every key and button in the browser, wins on all 16 stages, about six minutes.

## Wiring

For whoever merges the branch.

- Menu blurb: "Tissue packets decide who eats. Every stranger shows you the seat they want next; chope it and they take the next one. Get your group seats together before Enzo arrives with the trays."
- Genre: Puzzle. Route `/chope`.
- README Play: "**Chope!** A tilt-shift miniature puzzle in four Singapore hawker centres. Drop one tissue packet a turn and watch the ghosts move, so that Enzo's hungry group can sit down together."
- README Controls: "**Chope!** Mouse: click a stool. Keys: arrows pick a stool, Enter or Space chopes it, Z or U undo, H hint, R restart, P or Esc pause, M sound."
- README Tests: "`tests/chope.mjs` (rules and all 16 stages), `tests/chope-bot.mjs` (the emptiest-table recipe, a reader with a little lookahead, and random play), `tests/e2e/chope.mjs` (browser)."
- README Docs: "[docs/chope.md](docs/chope.md): Chope! rules, stages and art."
- Test script: `tsc --target es2022 --module es2022 --moduleResolution bundler --outDir .checks --skipLibCheck lib/chope-game.ts lib/chope-levels.ts lib/chope-art.ts && node tests/chope.mjs && node tests/chope-bot.mjs --quick`
