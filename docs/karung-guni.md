# Karung Guni

Game 136, at `/karung-guni`. Saturday morning in an old 1970s HDB estate. Enzo rides a rusty karung guni (rag-and-bone) tricycle cart from block to block. Dora goes up to the corridor gates and buys people's old things. Everything goes on one tall, wobbly pile on the cart, and the pile has to survive the ride to the scrap yard, where it is sold. Profit is what the scrap yard pays minus what Dora paid.

Desktop game. It is not built for phones: the page must not break on a phone, nothing more.

## Design rules

- **One new thing per stage.** Stage 1 is stacking only. Haggling arrives in stage 2, the ride in stage 3, and later stages add one twist each.
- **Fixed side-on camera.** The block fills the background; the cart sits at the foot of it. The ride scrolls the road under a cart that stays in the same place on screen.
- **One cue where the eye already is.** The tilt arc sits right above the pile. Everything that matters about balance is shown there.
- **Direct controls.** No momentum, drift or steering. Holding a lean key leans Enzo at once; releasing it straightens him at once.
- **Forgiving by default.** Assist is on by default: a wider safe zone (the red starts at 1.0 instead of 0.8), bumps telegraphed earlier (150 ticks, 2.5 s, instead of 110 ticks, about 1.8 s), and a ghost needle on the arc showing where the hanging item would leave the pile if dropped where it is. A falling pile loses the top item, not the whole load.
- **Show the next goal on screen** at all times, in one short line.

## The pile

The cart tray is 5 slots wide. Each item is a rectangle that is 1 to 3 slots wide and 1 or 2 rows tall, and has:

- `weight` (1–5),
- `buy` (the asking price), `sell` (what the scrap yard pays),
- `fragile` (glass and birdcages: if it falls it breaks and is worth nothing).

Placing: the current item hangs centred over the cart. Move it left or right (`←` `→` or `A` `D`: one tap is exactly one slot; holding repeats at a steady 8 slots a second after a quarter-second delay), or hover the mouse over the cart, and drop it (`Space`, `↓`, `Enter`, or a click, which drops it at the slot under the cursor; a click away from the cart does nothing). It lands on the highest thing under it, like a column stack. Each item is drawn filling its whole footprint and stands on a board as wide as it, so it plainly rests on what holds it up. Its weight badge and fragile `!` sit small on its top corners. There is no rigid-body physics. The pile is capped at 9 rows: a drop that would poke above row 9 is refused with a line saying so, and the landing outline turns red.

**Lean (the tilt).** The engine works out the pile's centre of mass from every item's weight and position. Tilt is how far that centre is from the middle of the tray, multiplied by a height factor (taller piles tip further). The tilt arc shows it as a needle: green, then amber, then red. If an item rests on nothing on one side (an overhang), its weight counts extra on that side: the arc shows a warning tick labelled "overhang ◀/▶", the unsupported corner of the item gets a small ⚠, and a note says "Overhang: the X hangs off on the left, so that side will push the pile" when it lands. The stage 1 intro card explains the slot numbers 1–5, the dashed landing box (red: it can't go there) and the ⚠ in one line each.

If a drop leaves the needle in the red while the cart is standing still, the item just dropped slides off at once (it is shown sliding, and a card says why). Nothing else falls. In stage 1 it goes back in the line on the void deck, where the waiting items stand in a row under a "Waiting on the void deck" label. In stages 2 to 6 a normal item goes back into Dora's hands to try another spot, but a fragile one (glass jars, the birdcage) breaks and is lost. Every slide-off costs the third star.

## Stage 1: stack it (one verb)

The scrap-yard uncle's lorry is late. Six items are waiting on the void deck, one at a time, and the goal line reads "Stack all 6 on the cart — keep the needle out of the red". There is no money and no ride. The stage is cleared when all six are on and the needle is out of the red. An item that slides off goes back into the queue. A dashed line marks slot 3, the middle of the tray. The tray is five slots wide, so a 2-wide item can't be centred: it starts over slots 2–3 and leans half a slot left, which is correct physics, and the stage 1 intro card says so. Its stars differ from the other stages: one for all six on, one for the needle in the green at the end, one for nothing sliding off.

## Stage 2: haggle (adds Dora)

Four households call down. For each one, Dora goes up to the gate and the neighbour holds out an item with an asking price. Dora makes an offer by choosing one of three buttons:

- **Cheeky** (40% of the asking price, rounded),
- **Fair** (70%),
- **Full price**.

The gate panel shows what the scrap yard pays for the item. Profit is what the yard pays minus what Dora paid; the stage 2 intro, the gate panel and the goal line all say so. Each neighbour has a hidden lowest price and a mood. The lowest price is never above the Fair offer, so **Fair is always accepted**. The face is a reliable tell: a cheerful neighbour's lowest price is never above the Cheeky offer, so a cheerful face **always** takes Cheeky, and an okay or grumpy neighbour's is always above it, so they never do (the floor is drawn from a band by mood: cheerful 30–40% of the asking price, capped at the Cheeky offer; okay 45–62%; grumpy 58–70%). The neighbour's face is the cue: an offer below their lowest price gets a frown and a counter-offer at the Fair price, and the mood drops one step. Two frowns and the gate shuts: no item, and a card says why ("Auntie Siew shut the gate: two cheeky offers in a row"). Dora can also say **No thanks** and leave. Each household's face shows its mood before the first offer (cheerful neighbours have a lower floor). The item bought is then stacked as in stage 1. Offers Dora can't afford are greyed out. The goal line shows the wallet and the profit target: Dora starts with $50 and the target is $36 profit. When the scrap-yard uncle pays, the sale goes into the wallet: the wallet counts up with a "+$N from the uncle" tag while the coins fly, and the result card has a Wallet row as well as Bought, Sold and Profit. Keys: `1` Cheeky, `2` Fair, `3` Full price, `4` or `N` No thanks.

At the end of the stage the uncle's lorry comes and the pile is sold where it stands. The sale plays for 1.5 seconds (the goal line says "The scrap-yard uncle is buying the pile…"), then the result card shows bought, sold and profit. Pause can't be opened during the sale or over the result card.

## Stage 3: the ride (adds Enzo's lean)

Stage 3 (and every later stage) starts with buying at the gates as in stage 2; then the cart has to be ridden to the scrap yard: 40 seconds of road along the estate. The road scrolls under the cart, and speed bumps, kerbs and corners come by. Each one is shown as a sign about 2½ seconds before it arrives with assist on (just under 2 seconds with it off), with an arrow above the pile showing which way it will push the needle and how hard (one to three chevrons). Bumps push harder on taller piles.

- Hold `←` or `→` (or `A`/`D`) to lean against it. The lean shifts the needle directly while held. There is no inertia. Leaning against a push soaks up all of it (at least the lean's own 0.65), so holding the told key from NOW (or a moment before) until the push has passed leaves the needle at the pile's own resting tilt: any pile that stood without sliding off rides through every push. Enzo's lean alone can never push the needle into the red: leaning the wrong way on a lopsided pile stops just short of the red line.
- The sign for the coming push stands on the near verge in front of the cart's front wheel, with its "◀ pushes left" or "pushes right ▶" label above it, from the warning until the push arrives. The pile is drawn with a dark outline so it stands out against the trees.
- A bump pushes the needle for a moment. If the needle reaches the red, the top item falls off onto the road. Fragile items break; others are left behind. After a fall there is a short grace (50 ticks) before another item can fall.
- A fall stops the ride with a card that gives the reason in plain words: "You weren't leaning", "Leaned the wrong way", "Let go too early" (leaned against the push but let go before it passed), or "The pile was too lopsided even with the lean" (overhanging items push it over, the rain soaked the paper, or the pile leans too far on its own), with what to do next time.
- The road has gaps between signs where nothing happens.

Delivered items are sold at the scrap yard. The result card lists what arrived, what fell, and the profit. A stage with a ride clears when something was bought and at least half of it arrives.

## Later stages (one twist each)

4. **Rain clouds.** A rain shower 30% of the way into the ride makes everything made of paper (newspapers, comics, cardboard) 1 heavier, so the pile shifts toward them. The forecast is shown on the intro card and at every gate before buying. While stacking, the needle, the ghost needle and the slide-off check judge the pile by the worse of how it leans now and how it will lean once the paper is soaked, so a pile that stood still also rides through the shower. The shower darkens the sky, with heavy slanting rain and wet sheen on the road; the weight badges on paper items turn blue and show the wet weight, each with a "+1 wet" pop, under a "Rain! Paper is 1 heavier now" banner.
5. **The birdcage.** A valuable but fragile birdcage that comes last and must ride on top: it can only be dropped over the highest point of the pile, and a drop anywhere lower is refused with a line saying so.
6. **Two blocks.** Two buying stops with a short ride (15 seconds) between them, then the long ride (35 seconds) to the yard.

Each of stages 3 to 6 buys at the gates first, with its own wallet and profit target: $60 and $20 (3 and 4), $70 and $30 (5), $80 and $28 (6).

Stars per stage: one star for each of three rules, and the result card lists all three, each lit (★) or unlit (☆) with its reason: finished (stage 1: all six on), the profit target (stage 1: the needle green at the end), and nothing sliding or falling off. The card is titled "Stage N done" when the stage clears and "Stage N: try again" when it doesn't. On stage 6 the goal line says Enter plays it again; there is no next stage.

In stage 6 the Block 43 neighbours live at their own Block 43 units, and Block 43 is painted green-blue where Block 41 is pink.

The stage select opens all six stages from the start (`1`–`6` or a click), each showing its stars and best profit.

## Characters

- **Enzo**, a grey chinchilla in a sweat-stained white singlet with a canvas money pouch, pedalling the tricycle cart.
- **Dora**, a cream-white chinchilla in a faded batik shirt with nothing on her head.
- **Neighbours**, all animals: Auntie Siew the water monitor lizard, Uncle Ah Hock the macaque, Mdm Rosnah the pangolin, Mr Pillai the otter, the Kopi Twins the mynas, and the scrap-yard uncle, a large water buffalo.

## Saves

`localStorage` key `karung-guni-v1`: stars per stage, best profit, and settings (assist, sound).

## Tests

- `tests/karung-guni.mjs` covers the engine: stacking lands on the highest support, the tilt maths, the slide-off when the needle is in the red, haggle outcomes and the gate shutting, and the ride's bump schedule and falls. The same seed always replays the same game.
- `tests/karung-guni.mjs` also holds the told lean from 0.3 s before every push until it ends, on every stage's schedule over 120 seeds with randomly placed (accepted) piles, and checks nothing falls; and checks each fall reason.
- `tests/karung-guni-bot.mjs` uses a **casual bot** with a human reaction delay (12–15 ticks) and lean noise; it must clear stages 1–3 with assist on. It uses only what the screen shows: it slides the item from the edge, skips spots whose landing box is red, reads the ghost needle with assist on and judges by eye (the weights it can see) with assist off.
- `tests/e2e/karung-guni.mjs` (Playwright, `--mute-audio`) drives every action on every screen and checks that the state changed: move, drop, each haggle button, No thanks, the gate shutting, lean in both directions, an item falling off and its fall card's reason, pause (and that `P` does nothing during the sale or over the result card), restart, settings and the result card; one tap moving exactly one slot, a held arrow repeating, and a click dropping at the slot under the cursor. Every card's text passes the `readable()` contrast check.
