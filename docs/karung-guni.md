# Karung Guni

Game 136, at `/karung-guni`. Saturday morning in an old 1970s HDB estate. Enzo rides a rusty karung guni (rag-and-bone) tricycle cart from block to block. Dora goes up to the corridor gates and buys people's old things. Everything goes on one tall, wobbly pile on the cart, and the pile has to survive the ride to the scrap yard, where it is sold. Profit is what the scrap yard pays minus what Dora paid.

Desktop game. It is not built for phones: the page must not break on a phone, nothing more.

## Design rules

- **One new thing per stage.** Stage 1 is stacking only. Haggling arrives in stage 2, the ride in stage 3, and later stages add one twist each.
- **Fixed side-on camera.** The block fills the background; the cart sits at the foot of it. The ride scrolls the road under a cart that stays in the same place on screen.
- **One cue where the eye already is.** The tilt arc sits right above the pile. Everything that matters about balance is shown there.
- **Direct controls.** No momentum, drift or steering. Holding a lean key leans Enzo at once; releasing it straightens him at once.
- **Forgiving by default.** Assist is on by default: wider safe zone, bumps telegraphed earlier. A falling pile loses the top item, not the whole load.
- **Show the next goal on screen** at all times, in one short line.

## The pile

The cart tray is 5 slots wide. Each item is a rectangle that is 1 to 3 slots wide and 1 or 2 rows tall, and has:

- `weight` (1–5),
- `buy` (the asking price), `sell` (what the scrap yard pays),
- `fragile` (glass and birdcages: if it falls it breaks and is worth nothing).

Placing: the current item hangs over the cart. Move it left or right one slot at a time (`←` `→` or `A` `D`, or by hovering the mouse) and drop it (`Space`, `↓` or a click). It lands on the highest thing under it, like a column stack. There is no rigid-body physics.

**Lean (the tilt).** The engine works out the pile's centre of mass from every item's weight and position. Tilt is how far that centre is from the middle of the tray, multiplied by a height factor (taller piles tip further). The tilt arc shows it as a needle: green, then amber, then red. If an item rests on nothing on one side (an overhang), its weight counts extra on that side, and the arc shows a small warning tick on it.

If a drop leaves the needle in the red while the cart is standing still, the top item slides off at once (it is shown sliding, and a card says why). Nothing else falls.

## Stage 1: stack it (one verb)

The scrap-yard uncle's lorry is late. Six items are waiting on the void deck, one at a time, and the goal line reads "Stack all 6 on the cart — keep the needle out of the red". There is no money and no ride. The stage is cleared when all six are on and the needle is out of the red. An item that slides off goes back into the queue.

## Stage 2: haggle (adds Dora)

Four households call down. For each one, Dora goes up to the gate and the neighbour holds out an item with an asking price. Dora makes an offer by choosing one of three buttons:

- **Cheeky** (about 40% of the asking price),
- **Fair** (about 70%),
- **Full price**.

Each neighbour has a hidden lowest price and a mood. The neighbour's face is the cue: a cheeky offer below their lowest price gets a frown and a counter-offer, and the mood drops one step. Two frowns and the gate shuts: no item, and a card says why ("Auntie Siew shut the gate: two cheeky offers in a row"). Dora can also say **No thanks** and leave. Each household's face shows its mood before the first offer (cheerful neighbours have a lower floor). The item bought is then stacked as in stage 1. The goal line shows the wallet and the profit target.

At the end of the stage the uncle's lorry comes, the pile is sold where it stands, and the result card shows bought, sold and profit.

## Stage 3: the ride (adds Enzo's lean)

Now the cart has to be ridden to the scrap yard: about 40 seconds of road along the estate. The road scrolls under the cart, and speed bumps, kerbs and corners come by. Each one is shown as a sign about 2½ seconds before it arrives (just under 2 seconds with assist off), with an arrow above the pile showing which way it will push the needle and how hard.

- Hold `←` or `→` (or `A`/`D`) to lean against it. The lean shifts the needle directly while held. There is no inertia.
- A bump pushes the needle for a moment. If the needle reaches the red, the top item falls off onto the road. Fragile items break; others are left behind.
- The road has gaps between signs where nothing happens.

Delivered items are sold at the scrap yard. The result card lists what arrived, what fell, and the profit.

## Later stages (one twist each)

4. **Rain clouds.** A rain shower makes the newspapers heavier (weight +1) during the ride. The forecast is shown at the gate before buying.
5. **The birdcage.** A valuable but fragile birdcage that must be stacked last (on top).
6. **Two blocks.** Two buying stops with a short ride between them, then the long ride to the yard.

Stars per stage: 1 for finishing, 2 for reaching the profit target, 3 for nothing falling off.

## Characters

- **Enzo**, a grey chinchilla in a sweat-stained white singlet with a canvas money pouch, pedalling the tricycle cart.
- **Dora**, a cream-white chinchilla in a faded batik shirt with nothing on her head.
- **Neighbours**, all animals: Auntie Siew the water monitor lizard, Uncle Ah Hock the macaque, Mdm Rosnah the pangolin, Mr Pillai the otter, the Kopi Twins the mynas, and the scrap-yard uncle, a large water buffalo.

## Saves

`localStorage` key `karung-guni-v1`: stars per stage, best profit, and settings (assist, sound).

## Tests

- `tests/karung-guni.mjs` covers the engine: stacking lands on the highest support, the tilt maths, the slide-off when the needle is in the red, haggle outcomes and the gate shutting, and the ride's bump schedule and falls. The same seed always replays the same game.
- `tests/karung-guni-bot.mjs` uses a **casual bot** with a human reaction delay (12–15 ticks) and lean noise; it must clear stages 1–3 with assist on.
- `tests/e2e/karung-guni.mjs` (Playwright, `--mute-audio`) drives every action on every screen and checks that the state changed: move, drop, each haggle button, No thanks, the gate shutting, lean in both directions, an item falling off, pause, restart, settings and the result card. Every card's text passes the `readable()` contrast check.
