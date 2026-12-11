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
- **Witnesses** (from day 2): one to three small statues stand to the side. Click one and a picture bubble shows what they saw.
- **Enzo's scroll** (from day 3): a "Send Enzo" button. Enzo runs off and comes back with a scroll showing a picture of the scene, which is always true.

Dora picks a gate, then presses **Stamp** (the red seal). The guards open that gate.

- **Right:** the soul goes through, the comic line plays, the magistrate nods, next case.
- **Wrong:** the gate sends the soul back, and the line names the clue that pointed elsewhere, e.g. "The Court of Trays sends him back. The cat saw him cut the queue, not leave a tray." The magistrate's frown grows one notch.

**The frown.** The meter at the top moves only on wrong sends. There is no clock and asking for clues costs nothing. Three wrong sends in one day and the King adjourns: the day restarts, with no other loss. (The pitch said "before the magistrate loses patience"; this keeps the idea without time pressure.)

A day is 3 to 5 cases. Finishing a day gives a stamp in the clerk's book, and a star for a day with no wrong sends. The stamp book is the day select.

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

Every rule in this table is the whole of the logic, and the case data says which clues each case uses. The day's intro card states its one new thing in one line and the first case of the day is the easiest example of it.

## Case data

```ts
type Pic = string;                 // pictogram id, e.g. 'tray', 'queue', 'phone', 'ringtone', 'cat'
interface Witness { who: string; saw: Pic[]; wrong?: boolean }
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

## Controls

Mouse or touch: click the witnesses, Send Enzo, a gate, then Stamp. Keyboard: `1` to `9` and `0` pick a gate, `W` cycles witnesses, `E` sends Enzo, `Enter` or `Space` stamps, `Esc` pauses.

## Art manifest (all painted, Codex; references: `clerk.png` mock-up, `public/haw-par/` court paintings, `ref-pair.png`)

- Court backdrop (the Second Court interior: the high bench, pillars, rockwork, floodlit), plus a title card and an ending card.
- The magistrate (red face, green and gold robe): calm, frown 1, frown 2, angry (adjourn), nod, laugh (the last case).
- Ox-Head and Horse-Face guards: stand, open the gate.
- Dora, cream-white fur, ruby eyes, in a dark blue official robe and a small black scholar's cap, nothing else on her head: idle reading, writing, looking at a witness, stamping, cheering, worried.
- Enzo, grey fur, in a red runner's vest, nothing on his head: idle, run off, run back, holding up the scroll, shrug, cheer.
- About 16 souls (aunties, uncles, a student, a delivery rider, a bus commuter, the King himself for day 10), each a strip of 3: nervous, relieved (sent right), dismayed (sent back).
- About 8 witness statues (the cat, a hawker, a cleaner auntie, a pigeon, a bus driver, a schoolboy, a security guard, a temple lion), each idle and talking.
- The ten gates, closed and open, with their icon plaques.
- About 30 pictograms on parchment: each deed, places, people, sounds, a clock.
- Ten small comic sentence vignettes, one per court (no harm shown).
- The 512 menu icon in the house style.
