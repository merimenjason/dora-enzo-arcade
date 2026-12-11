# Court Clerk

Game 133, at `/court-clerk`. A gentle deduction game, set in the underworld courts of Haw Par Villa in Singapore after closing time. The Second King's clerk has gone off on leave, so Dora sits at the clerk's desk for the night shift and Enzo runs errands as the court runner. Neighbourhood souls arrive one at a time with a small misdeed, and Dora sends each through the right one of ten gates. The courts and their wrongdoings are this game's own comic ones, not the real villa's: nothing scary is ever shown. A sentence is a comic sound and one line ("Sixty years of clearing trays at Old Airport Road").

It shares Haw Par Afterhours' world and painted-concrete look (game 132), but none of its code.

## The court

Ten gates stand down the right side of the screen. Each has one painted icon. Only some are open at first; locked gates are dimmed and cannot be picked.

| # | Gate | Wrongdoing | Icon | Opens |
|---|---|---|---|---|
| 1 | Court of Trays | left a tray on the table | tray | day 1 |
| 2 | Court of Queues | cut a queue | queue rope | day 1 |
| 3 | Court of Chope | reserved a seat with a tissue packet | tissue packet | day 2 |
| 4 | Court of Litter | dropped litter | crumpled wrapper | day 3 |
| 5 | Court of Durians | brought a durian on the MRT | durian | day 4 |
| 6 | The Wheel | did nothing wrong: back up to the living | lotus wheel | day 5 |
| 7 | Court of Loud Phones | a speaker-phone call on the bus | phone with sound waves | day 6 |
| 8 | Court of Free Samples | took every free sample | sample cups | day 7 |
| 9 | Court of Fibs | lied to the court (about which deed) | crossed fingers | day 8 |
| 10 | Court of Rude Words | scolded the hawker auntie | angry speech bubble | day 8 |

## One case

A soul walks in and stands before the desk, nervous. Dora has:

- **The ledger** (always): a page of pictograms of what the soul did that day. Each deed pictogram matches one gate's icon, so the first cases need nothing else.
- **Witnesses** (from day 2): one or two small statues stand to the side (the page has a third spot, unused by the cases as built). Click one and a picture bubble shows what they saw. The statues stand in front of the guards, so each bubble floats beside its statue, toward the middle of the court: the page works out the offset from the guards' widest painted frames (open-gate poses included) so a bubble never overlaps Ox-Head or Horse-Face.
- **Enzo's scroll** (from day 3): a "Send Enzo" button. Enzo runs off and comes back with a scroll showing a picture of the scene, which is always true.

Dora picks a gate, then presses **Stamp** (the red seal). The guards open that gate.

- **Right:** the soul goes through, the comic line plays, the magistrate nods, next case. The sentence picture is the court's empty scene (`vigC`, `vigD`) with the sentenced soul standing in it in their relieved pose, so two souls sent to one court get different pictures. The King's own sentence on day 10 keeps its painted vignette.
- **Wrong:** the gate sends the soul back, and the line names the clue that pointed elsewhere, e.g. "The Court of Trays sends him back. The cat saw him cut the queue, not leave a tray." The magistrate's frown grows one notch.

**The frown.** The meter at the top moves only on wrong sends. There is no clock and asking for clues costs nothing. Three wrong sends in one day and the King adjourns: the day restarts, with no other loss. (The pitch said "before the magistrate loses patience"; this keeps the idea without time pressure.)

A day is 3 to 5 cases. Finishing a day gives a stamp in the clerk's book, and a star for a day with no wrong sends. The stamp book is the day select. The "Day stamped" card sits under the painted book (`book.webp`), and the book shows the existing imprint and star sprites from `ui` in its ten painted boxes (days 1 to 5 on the left page, 6 to 10 on the right; the box rectangles are `BOOK_BOXES` in the page, measured from the painting): an imprint for every day done, a star where earned, and today's thumping in.

## One new thing a day

| Day | New thing | Gates open | Cases |
|---|---|---|---|
| 1 | The ledger: match the deed to the gate icon | Trays, Queues | 3 |
| 2 | An ink blot hides the deed: click the witness | + Chope | 3 |
| 3 | Enzo's scroll | + Litter | 4 |
| 4 | Two witnesses disagree: one is wrong, and the scroll says who | + Durians | 4 |
| 5 | Mistaken soul: the ledger names a deed, but the scroll shows someone else did it, so the soul is innocent | + The Wheel | 4 |
| 6 | Heard, not seen: a witness bubble can show a sound (a ringtone, shouting) | + Loud Phones | 4 |
| 7 | Two deeds on one page: send to the one the scroll caught them doing | + Free Samples | 4 |
| 8 | The soul's excuse: the soul speaks and says it was something else; if a clue shows the soul lied, the Court of Fibs | + Fibs, Rude Words | 5 |
| 9 | Busy night: everything mixed | all | 5 |
| 10 | The last case: the King's own kaya toast has gone missing, and the clues point at the King himself | all | 3 |

Every rule in this table is the whole of the logic, and the case data says which clues each case uses. The day's intro card states its one new thing in one line and lists the gates opened that day; the first case of the day is the easiest example of it.

As built there are 39 cases (3, 3, 4, 4, 4, 4, 4, 5, 5, 3). Notes on how the rules came out:

- **Culprits** (day 5 on): the scroll can show the deed with someone else beside it: a pigeon, the wind, a monkey or, on day 10, the King. Then the soul did nothing and goes to The Wheel.
- **Sounds** (day 6 on): a witness bubble with an ear and a sound means it only heard it. A ringtone points to Loud Phones, a clatter to Trays, shouting to Rude Words, a stink to Durians.
- **Excuses** (day 8 on): the soul's speech bubble names a deed. If the excuse matches the clues it is just the deed; if a clue shows something else, the soul lied, and lying to the court is the Court of Fibs.
- **Day 10:** two souls are blamed for the missing toast but the scroll shows the King took it (The Wheel); then the King himself comes before his own bench, claims he did nothing (The Wheel), and the scroll shows him at the free samples, so he goes to Fibs.

The clerk's note at the top left always says what to do next: read the ledger, ask the witness when an ink blot hides the deed, send Enzo when the witnesses could be wrong, pick a gate, press Stamp.

## Case data

Cases are data in `lib/court-clerk-game.ts`; the `why` lines are written by the solver from the first clue that rules each wrong gate out, so they never drift from the clues.

```ts
type Pic = 'tray' | 'queue' | ... | 'ring' | 'clatter' | 'yell' | 'stink' | 'blot' | 'pigeon' | 'wind' | 'monkey' | 'king' | ...;
interface Witness { who: Who; saw: Pic[]; wrong?: boolean }   // Who: cat, hawker, cleaner, pigeon, driver, schoolboy, guard, lion
interface Case {
  id: string; day: number; soul: string;          // soul sprite id
  ledger: Pic[]; blot?: number;                   // index of the blotted pictogram
  witnesses: Witness[]; scroll?: Pic[];           // scroll is always true
  excuse?: Pic[];                                  // day 8+
  answer: number;                                  // gate 1..10
  why: Record<number, string>;                     // wrong gate -> the line naming the clue that pointed elsewhere
}
```

## Checks the tests must make

- **Uniqueness:** for every case, a rule-based solver that reads only the clues the case shows (the ledger without the blotted pictogram, witnesses, the scroll if the day has it, the excuse) finds exactly one open gate consistent with them, and it equals `answer`.
- **Reachability:** every clue the solver needed is behind a visible action that day (the Send Enzo button exists from day 3, and so on).
- **Wrong lines:** every open wrong gate has a `why` line.
- **Days:** each day adds exactly the gates in the table, and the first case of each day uses its new thing.
- A bot plays every day with the solver; an idle player sends nothing and the frown never moves.

As built: `tests/court-clerk.mjs` (engine: all of the above, plus frown, adjourn and restart, determinism and the save loader), `tests/court-clerk-bot.mjs` (the solver plays all ten days: 39 sends, none wrong) and `tests/e2e/court-clerk.mjs` (muted Chromium from the menu card: title, settings, stamp book, every day's new thing, a wrong send and its line, an adjourn and restart, every key, pause, reset and the back link; it checks that every pose really moves and that the text on every card has at least 4.5:1 contrast; that two souls sent to the Court of Trays on day 1 get different sentence pictures; that the painted stamp book shows an imprint in each done day's box and a star in each starred one; and, on every case with witnesses, that no bubble's box overlaps a guard's, the soul's or another bubble's, checked again while the gate opens). Run with `npm run test:court-clerk`, `npm run bot:court-clerk` and `npm run test:e2e:court-clerk`.

## Save

`localStorage` key `court-clerk-v1`: `{ v: 1, done: number[], stars: number[], sound: boolean }`. Day N opens when day N−1 is done. Bump the key's version if the shape changes.

## Controls

Desktop, mouse and keyboard (no phone layout). Mouse: click the witnesses, Send Enzo, a gate, then Stamp. Keyboard: `1` to `9` and `0` pick a gate, `W` cycles witnesses, `E` sends Enzo, `Enter` or `Space` stamps and moves on from a verdict card, `Esc` pauses. Enter and Space stamp even when a gate or witness button has focus, so click-then-Enter works. The camera is fixed: the whole court is one painted stage (1536×1024, scaled to the window).

## Art manifest (as built)

All painted with Codex (33 images: 32 game paintings and the menu icon), with the mock-up `clerk.png`, Haw Par's judge, guard and soul paintings and the Dora/Enzo reference pair as references. Sprites were painted as strips on a flat background and cut into atlases by `cut.py`; sources, prompts and the cutter live outside the repo in `arcade-protos/court-clerk/`. Output: `public/court-clerk/*.webp` and the frame table `lib/court-clerk-atlas.ts`.

| Sheet | Frames |
|---|---|
| `bg`, `title`, `ending`, `book` | the court backdrop, the title card, the kaya-toast ending, the stamp book on its desk |
| `magA`, `magB` | the King: calm, blink, frown 1, frown 2; angry, nod, laugh ×2 |
| `ox`, `horse` | Ox-Head and Horse-Face: stand ×2, open the gate ×2 |
| `doraA`–`doraC` | Dora (cream-white, ruby eyes, dark-blue robe, black scholar's cap only): reading ×2, writing ×2; looking at a witness ×2, stamping ×2; cheering ×2, worried ×2 |
| `enzoA`–`enzoC` | Enzo (grey, red runner's vest, bare head): idle ×2, running off ×2; running back ×2, holding up the scroll ×2; shrug ×2, cheer ×2 |
| `soulA`–`soulG` | 14 souls (Auntie Lim, Uncle Tan, Mei Ling, Ah Huat the rider, Ms Goh, Ah Gong Seah, Darren, Mr Ong, Mrs Rao, Uncle Kopi, Auntie Siti, Recruit Wei Jie, Trishaw Uncle Ali, the King): nervous, relieved, dismayed |
| `witA`, `witB` | 8 witness statues (cat, hawker, cleaner auntie, pigeon, bus driver, schoolboy, security guard, temple lion): idle, talking |
| `gatesA`, `gatesB` | the ten gates, closed and open |
| `pictoA`, `pictoB` | 30 parchment pictograms: deeds, sounds, culprits, places, marks |
| `vigA`, `vigB` | ten comic sentence vignettes, the King with his toast, and the King napping (adjourned); only the last two are shown now |
| `vigC`, `vigD` | the ten sentence scenes again, painted empty (from `vigA`/`vigB` as references) so the sentenced soul's own sprite stands in them |
| `ui` | the seal stamp, the frown plaque, the stamp imprint, the star, the ledger, the speech and thought bubbles, Enzo's flag |

Single-frame poses also get a small CSS motion (breathing, trembling, hopping), and the browser suite checks that every pose changes on screen.

The menu icon is `art/arcade-icons/single-court-clerk.png` (house-style prompt, Pips and Market as references).
