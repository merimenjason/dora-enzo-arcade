# Estate Sale of the Century

A single-player desktop auction and shop game at `/estate-sale`. Dora bids, Enzo appraises, and their little store runs on clocks, copies and questionable accounting.

## First morning

1. Start a new game. The seed is optional. **Sunday sale** starts with $230 and charges 52% rent. **Shopkeeper** starts with $155. **High stakes** has deeper rival pockets and 127% rent.
2. Peek inside the three lockers. The shutters stay open for five seconds. Inspect Lot 01 to pin it, reveal grades and add its pieces to the permanent catalogue. Unlimited preview is available in Settings.
3. Bid for the locker. Felix is sweating. Bluff to win at the asking price.
4. Click C1 to place the Hungry wardrobe beside the Mint copier. The workbench selects the scuffed tray duck. Press R to repair it and sell it to Dr Bill.
5. Selling rings the Cuckoo clock. The copier prints a replica of the original duck on A1. The wardrobe eats the replica and opens another shelf slot. Later meals earn $20 until you increase your shelf limit.
6. Use the rest of your visitors and set up for midnight. Check the close preview before committing. The delivery tray goes to clearance every night for 25% of ticket, rounded per piece.

## Trading

You can buy one locker of four items per day. Inspect a locker to reveal prices, then click its contents to read individual effects. Rivals learn your purchasing habits. A repeat family makes them bid higher, particularly Felix. Win another family or skip a morning to let the interest cool.

Each bid offers the displayed price. A counter raises the next bid by $6, or $9 from the fourth lease. A bluff adds pressure without charging you more. If the rival calls, their ceiling rises by $8 and future bluffs weaken. Fold to leave that locker behind. Skip the entire auction to polish the gavel for $18.

You can barter when your display holds a qualifying item. Felix takes replicas, Dr Bill takes mint originals, and Count Lad takes scuffed pieces. The rival selects the cheapest eligible piece, credits 75% of ticket up to the asking price, and leaves you the locker for the balance. Check the proposed shelf position before agreeing.

Every visitor buys one piece. The specialist premium applies to their current favourite family. They deduct 16% from the ticket for any other family. Felix pays face value. Haggle once per buyer for a chance at +30%, risking −22%. Regular visitors are easier to persuade. Sell three mint originals from this week's house to matching collectors for a guild badge and $80 on rent night.

## The shop

Click a piece for its rule, condition, ticket and offers. Drag to move or swap. Alternatively, click an empty destination with a piece selected, or select the same piece twice to move it onto another piece. Orange ! means scuffed, ★ means mint and R means replica. A scuffed piece is worth 46% of base and a mint piece 142%. Replicas retain powers and fetch 55% of their ticket before sale bonuses. Repairing a replica improves condition. A Backward clock can turn it into an original.

Display effects activate on the shelves. Touching means horizontally or vertically adjacent, without wrapping. Sale breakdowns show the active modifiers. The sell button includes any immediate chime income. Midnight resolves in reading order, one turn per piece present when the chime began. A moving piece keeps its turn. New replicas wait until the next chime. Displayed clocks share one chime on sale. At close, the shop rings again.

A Ghost till doubles other sales and attracts two ghosts. Extra tills do not multiply the charge again. At closing, ward pieces clear one ghost each. If five or more remain, Rev. Crumb demands $30 plus $28 per ghost or your most valuable display piece. Either settles the haunting.

## Seven leases

Each lease lasts five trading days. The base rent schedule is below. Pay on time for a new shelf slot and a choice of three keepsakes from a pool of twelve, or take $100 instead. The seventh payment wins the deed. A missed payment lets you replay that lease from its first morning.

| Auction house | Family | Rent | House rule |
| --- | --- | ---: | --- |
| Widow Wren’s | Oddities | $410 | All pieces are oddities |
| The Last Supper Club | Kitchen | $820 | Sell beside another kitchen piece for $15 extra |
| Bank of Piggy | Toys | $1,180 | Restoring a scuffed toy adds $15 |
| Encore Hall | Music | $1,540 | Music sold on the floor rings midnight |
| The Glasshouse | Garden | $1,830 | Displayed garden pieces grow by $4 per chime |
| The Salty Gavel | Voyage | $2,160 | The first voyage piece on the tray clears at full value |
| No. 13, Cemetery Lane | Occult | $2,550 | Occult sales add $30 and a ghost |

## Controls and saving

| Key | Action |
| --- | --- |
| B / L / ? | Catalogue, ledger, field guide |
| Escape | Close a panel or open settings |
| M / R / Z | Move, repair, undo last move or repair |
| 1–4 | Choose a buyer |
| N | Preview closing |

A single local save under `estate-sale-v1` holds the campaign, current lease checkpoint, catalogue, best sale and win count. The catalogue tracks 112 pieces across games. A fresh campaign replaces the current run and preserves the archive. Settings under `estate-sale-v1-prefs` cover music, effects, reduced motion and unlimited preview. If browser storage is unavailable, the game works for the current tab session.

## Implementation and tests

The deterministic state transition lives in `lib/estate-sale-game.ts`. The shop uses the same transition for forecasts and commitments. `lib/estate-sale-catalogue.ts` holds item effects, rules, voices and upgrades. The client route uses locally served WebP miniatures and distinct poses for Dora and Enzo. The soundtrack is optional. The gavel, repair taps and checkout sounds use Web Audio.

Run from the repository root. Use a running arcade server for the browser smoke test.

```sh
node_modules/.bin/tsc lib/estate-sale-game.ts --target es2022 --module es2022 --moduleResolution bundler --skipLibCheck --strict --outDir .checks
node tests/estate-sale.mjs
node tests/estate-sale-bot.mjs
BASE_URL=http://localhost:3182 node tests/e2e/estate-sale.mjs
```

The rules suite checks all item assets, deterministic saves and previews, auction tells and barter, sales, repair, midnight ordering, the exorcist and rent. The campaign test compares a shelf-building strategy against a simple reseller across eight seeds. The Playwright test covers the opening combination through the next day's auction and a reload. Set `ES_SHOTS` to an existing folder to capture the main screens.
