# Packet C-gardens: chapter 4, Grove lights (05-12-2026)

Files:

- `lib/skyline-chapter-gardens.ts`: the stages, the rules and the bot.
- `lib/skyline-chapter-gardens-scene.ts`: the drawer.
- `tests/skyline-ch-gardens.mjs`
- `tests/e2e/skyline-ch-gardens.mjs`
- chapter 4's rows in `PRINTS` in `tests/skyline-chapters-print.mjs`

The chapter is not in `LIVE`.

## The stages

Every stage is at dusk and has no timer. Each beacon is also its stage's start point, and the start yaw faces the stage's first goal.

| Stage | New idea | Help on | Help off |
| --- | --- | --- | --- |
| 4.1 Switch the grove on | fly into a switch | 6 switches on Supertree crowns, reach 4 m | reach 2.5 m |
| 4.2 Reel them in (lends the **tractor**) | hold I to reel a drone in | 3 tangled riders | 4 riders |
| 4.3 Orchid tow | tow a heavy thing on the beam | the crate drags you to 0.6 speed; the drop reach is 6 m | 4 m |
| 4.4 Cloud Forest kite-rig (boss) | pull its anchor pins with the beam | 4 pins (1.5 s of I each), core 8 hp, band warns 2.5 s, then sweeps 0.6 s, gap 3.3 s, ±3.6 m | 6 pins, core 14 hp, warns 1.4 s, sweeps 1.8 s, gap 1.8 s, ±5 m |

- **4.1:** each switch lights when Dora's body comes within reach. It sends a spark (a `hit` event, not `ring`: the scene's `ring` handler reads chapter 1's `RINGS`).
- **4.2:** the riders are drones tagged `rider`.
- **4.3:** the crate is a drone tagged `crate`.
  - While it is held, the beam drains at half the usual rate, so one full bar carries it well past the Flower Dome. Let go and it settles to the ground.
  - It is delivered when it comes within the drop reach of the gold pad on the Flower Dome lawn, less than 4 m above the pad. The pad is a marker, not a landing pad: landing on it used to release the crate.
- **4.4:** the pins are drones tagged `pin`, held still.
  - When the last pin is out, the rig sags (a safe 1.3 s pause), then the core opens. The core is a drone tagged `core`.
  - The red band is set at Dora's height when it starts its warning, and it reaches 70 m round the dome. It never returns goal kind `'boss'`.
  - The knock-out line is "The kite-rig's red band knocked you out of the sky."

## Numbers (bots)

`tests/skyline-ch-gardens.mjs`, 5 seeds each:

| Bot | Help on | Help off |
| --- | --- | --- |
| casual | 5/5, 50 s (stages 14/5/6/14) | 5/5, 63 to 70 s |
| steady | 5/5, 48 s | 5/5, 60 s |

- **Never dodging the band** (the kite-rig alone, 5 seeds, `RECKLESS`):
  - Help on: wins 5/5. It was never hit, so the help-on band is a warning more than a threat.
  - Help off: knocked out on every seed (2 to 18 times), and it reaches 0 energy on every seed.
- **First-timer model:** 100 seeds at 12, 20 and 28-tick lag. A clear counts only on the first try, without a knock-out, and within 2 minutes.

  | Stage | Help on | Help off |
  | --- | --- | --- |
  | 4.1 | 100/100 (14 to 15 s) | 100/100 (16 to 17 s) |
  | 4.2 | 100/100 (7 s) | 100/100 (7 to 8 s) |
  | 4.3 | 100/100 (6 s) | 100/100 (6 s) |
  | 4.4 | 100/100 (15 to 21 s) | 100/100 (25 to 28 s) |

  Read these with care: the model shares the story bot's know-how, and only its seeing is restricted.
  - It is `gardensBot` (the same route round the crowns, the same stand-offs, the same rest on an empty power bar), seeing everything `lag` ticks late.
  - When the marker is off the chase camera and more than 14 m away (30 m at the kite-rig, which is big), all it has is the edge arrow. It turns towards it, flies on only when the arrow says ahead, and climbs or drops only when the target is steeply above or below.
  - It holds I only on something it saw in front of it. Its turns go through the page's turn easing, and it stops up to 4 m short.
  - It doesn't overshoot, and it never misreads what a stage asks for.
  - Before the "seen only" rules were added, 4.1 and 4.4 scored 0/100: the model stalled under a crown and over the rig. That was the model's fault, not the game's.
- The suite takes about 96 s of CPU, most of it in the first-timer table.

## For the other packets

- **S (scene):**
  - The scene draws the chapter through this drawer (seen in the e2e's screenshots).
  - Please skip the drones tagged `crate`, `pin` and `core` when drawing drones and their HUD pips; the drawer draws those. Riders are ordinary drones.
  - The drawer asks for K1's models: `kaki/kaki.glb#kaki-rig`, `kaki/rig-kite.glb#kite-rig`, `grove-switch`, `orchid-crate` and `anchor-pin`. `KAKI` in `lib/skyline-city.ts` is still empty, so today every one falls back to a placeholder shape. Those models have never been rendered here.
  - The kite is shrunk to the rules' rig (its 24 × 29 m becomes about 15 m), and its `cable`/`pin` bones are folded away, because the pins are the rules' own.
  - The switch's lever is turned up when its switch is lit.
  - No clips are played yet (no `AnimationMixer`).
  - The dotted beam line uses `beamWouldTake`, a copy of the engine's cone check, because `towTarget` is protected.
- **U (page):** a lent power survives the stage-clear stars now; no other ask.
- **I (integration):**
  - Fill `KAKI` (`kaki`, `rig-kite`, `props-story`), then look at chapter 4 again: the kite's scale and its folded cables are untested with the real file.
  - Chapter 4 has no timers.
  - The crate's weight is done in the rules, by scaling Dora's move each tick from where she was at the end of the last tick, because `load` is protected.
  - The chapter module imports `BODY_Y`, `DT`, `fwdOf`, `insideSolid`, `rng`, `wrap` and `NONE` from `skyline-game`, `SUPERTREES_MORE` from `skyline-districts`, and `VERBS` from `skyline-suits`. That is more than the kit plus types, but none of it is circular.
- **The e2e:**
  - It starts the chapter with U's `playChapter(4, stage)` and plays every stage with real keys, muted.
  - It teleports to each target, and it holds the band back during the core fight, so the band's dodge is played only in the engine tests.
  - The page doesn't expose the scene, so the test runs a second copy of the drawer against a scene of its own to check the named props. The screenshots show the page's own drawing.
  - It imports the chapter module from the URL the page loaded, because the dev server may add `?t=`, and `gardensOf` keeps its state in a WeakMap.
