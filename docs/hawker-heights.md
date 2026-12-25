# Hawker Heights

Game 140, at `/hawker-heights`. A management sim: Dora has one kopi stall in an empty hawker centre, Enzo clears the tables, and you fill the other stalls and grow the place to five stars. It is built for a phone held upright and short sessions; on a wide window the game stays a phone-shaped column. Written 25-12-2026.

## Files

| Part | File |
| --- | --- |
| Rules: stalls, sets, customers, training, contests, goals, stars, saves | `lib/hawker-heights-game.ts` |
| Picture: sky, flats, stalls, tables and customers on a small canvas scaled up | `lib/hawker-heights-scene.ts` |
| Pixel-art kit: hard-edged shapes, lettering, the animals, the isometric room, icons | `lib/hawker-heights-art.ts` |
| Page: markup, then `mount`, which wires up input, the clock, the panels and saving | `app/hawker-heights/page.tsx`, `app/hawker-heights/ui.ts` |
| Styles (every rule under `.hh`) and sound (off until switched on) | `app/hawker-heights/hawker-heights.css`, `app/hawker-heights/sound.ts` |
| Tests | `tests/hawker-heights.mjs`, `tests/hawker-heights-bot.mjs`, `tests/e2e/hawker-heights.mjs` |

There are no image files: everything is drawn in code.

## A day

1. **Plan.** Nothing moves. Rent, move (`$30`) or pack away stalls. A packed stall keeps its level and training and comes back free.
2. **Open.** A day is 60 seconds of trading at normal speed (breakfast, lunch and dinner, 20 seconds each), then the last customers finish. Opening any panel pauses it. Speeds are ×1, ×2 and ×4.
3. **Close.** A summary, then on every fifth day a contest, then the next plan. Tomorrow's weather is shown a day ahead.

Customers come in at one of two doors, pick a stall by how much they want it and how long its queue is, order, and take a clean seat if there is one. With no clean seat they take the food away and leave less happy. Someone who has waited too long gives up. One in four clears their own table (more with a tray return); Enzo clears the rest, and you can tap a table with a sign over it to clear it yourself.

## Neighbours

The stalls stand in one row round the two back walls, so each has at most two neighbours, and the row carries on round the corner. Sixteen pairs make a **set**: both stalls sell for 25% more, and 40% of their customers also buy the neighbour's dish at 80% of its price. The bonus grows to 35% after the set has run for 4 days and 50% after 10. Finding a set pays 8 hearts and 10 towards the next star. Each hint in the set book describes its pair without naming it.

Three kinds of pair **clash**, and both stalls sell for 20% less: durian beside anything but ice kachang, ice kachang beside a grill, and two noodle stalls.

## Cash, hearts and stars

- **Cash** rents and improves stalls (to level 5) and buys tables, fans, a tray return and fairy lights.
- **Hearts** come from happy customers and pay for training. Hawkers learn taste, speed and charm, up to 10 each. Enzo learns legs, hands (10 each) and arms (4). Every lesson costs 3 more than that pupil's last one.
- **Stars** need 130, 520, 1,400 and 3,400 fame. Each brings new hawkers.
- **Wings** each add a stall at both ends of the row. The first costs $2,400 from three stars and makes room for nine tables. The second costs $5,000 from four stars and makes room for twelve, for ten stalls in all. Its floor is longer on the right (16 by 13), because the row starts further out on that side.

A customer's happiness starts at 44 and gains 4 a point of taste, 5 a stall level, 5 a fan level, 8 for a dish they like and 8 for a set. It loses 2.5 for each second in the queue and 22 for no seat. From 45 it is worth one heart, from 62 two and from 80 three.

## Balance

`npm run bot:hawker-heights` plays 24 seeds each with two bots. The careful one looks for sets, trains everyone and replaces weak stalls; the careless one rents and places at random and seldom trains. On 25-12-2026:

| Bot | 2 stars | 3 stars | 4 stars | 5 stars |
| --- | --- | --- | --- | --- |
| Careful | day 5 (4-5) | day 9 (9-10) | day 15 (14-16) | day 22 (20-23) |
| Careless | day 5 (4-6) | day 13 (9-15) | day 21 (16-25) | day 31 (25-38) |

The careful bot saves for the second wing as soon as it has four stars and builds it at about day 21. By day 40 a centre with it earns about 30% more a day than one without.

The bot fails if a careful game takes more than 30 days, if the middle careful game takes fewer than 16, if a careless game takes more than 50, if care saves fewer than 4 days, or if fewer than 20 of the 24 careful games can build the second wing before their fifth star.

## Saving

The whole game state is plain JSON under `hawker-heights-v1` in `localStorage`, saved every few seconds of trading, after every purchase and when the page is hidden or left. A save made in the middle of a day carries on from the same moment. A damaged save is ignored. A save from before the second wing is brought up to date when it loads (`load`): it keeps everything, and its place in the goals moves past the new one. **Copy my save**, under More, gives a code that holds a whole game, and shows it to select by hand where the browser refuses the clipboard. **Bring in a save**, on the title and under More, takes that code (`pack` and `unpack` in the rules; codes start `HH2.`, and the older `HH1.` still works) and carries on from it. A code that is cut short, altered or can't be played on from is refused, and a game already here is replaced only after a question. `?seed=4` starts the next new game from that seed, and `window.__hawker()` returns the running game for the browser test.

## Picking this up

- **State on 25-12-2026:** the game, the second wing and Copy my save are all on `main` and live (pull requests 313, 314 and 315). Nothing is half done.
- **Never run in a browser by a test:** `tests/e2e/hawker-heights.mjs` was written where no browser was available, and CI doesn't run the browser suites. Run it once with `npm run dev` going, and fix the test or the game if they disagree.
- **Site-wide styles reach the panels.** `app/globals.css` styles bare elements for the arcade's dark pages: pale text for `p`, a margin under `header`, faded disabled buttons. `hawker-heights.css` hands them back near the top, and `tests/hawker-heights.mjs` checks that it still does. A new bare element in a panel needs the same care.
- **People have games under way.** The key stays `hawker-heights-v1`, and `load` brings older saves up to date, so don't bump it. A new field needs a default there. `goal` is a position in `GOALS`, so a goal added anywhere but the end needs the same step the second wing's goal has in `load`. When an older copy of the game couldn't read a new save, raise the `HH2.` that `pack` writes and let `unpack` take the older ones too.
- **There is a second copy**, a claude.ai page kept outside this repository. Its rules, picture and art files are made from the three `lib/hawker-heights-*.ts` files, and its panels follow `ui.ts` by hand. A change here doesn't reach it, so say so when you change the rules or the save.
- **Worth doing next:** a painted menu icon (the prompt is in `art/arcade-icons/high-resolution-icons.md`).
