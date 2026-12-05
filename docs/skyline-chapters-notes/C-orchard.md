# Packet C-orchard: chapter 7, Light-up (06-12-2026)

Files:

- `lib/skyline-chapter-orchard.ts`: the stages, the rules and the bot.
- `lib/skyline-chapter-orchard-scene.ts`: the drawer.
- `tests/skyline-ch-orchard.mjs`
- `tests/e2e/skyline-ch-orchard.mjs`
- chapter 7's rows in `PRINTS` in `tests/skyline-chapters-print.mjs`

The chapter is not in `LIVE`.

## The stages

Every stage is at dusk and has no timer. Each beacon is also its stage's start point, and the start yaw faces the stage's first goal.

| Stage | New idea | Help on | Help off |
| --- | --- | --- | --- |
| 7.1 Arch by arch | a goal that is only open for a while | 8 arches, each lit 8 s | lit 5 s |
| 7.2 Gift drop | several things falling at once | 8 gifts, 5 to the basket, 1 at a time, falling 2.5 m/s, catch 4.5 m (or a column of light 6 m wide) | 6 of 8, 2 at a time, 3.5 m/s, catch 3.5 m (column 4 m) |
| 7.3 Istana hush (lends the **tractor**) | a no-blast zone | 5 riders on the Istana lawn | 7 riders |
| 7.4 Ribbon-mech (boss, lends the **pods**) | two weak spots at once | 3 layers; second bulb within 3 s; band warns 2.5 s, sweeps 0.6 s, ±3.6 m | second bulb within 2 s; warns 1.4 s, sweeps 1.8 s, ±5 m |

- **7.1:** the arches are the district's light-up arches (`ARCHES`, x -420 to -700, z from `roadZ`), flown east to west.
  - An arch counts when Dora's body crosses its plane between the legs (|z| < 8 m) and under its 13 m top, either way. Through it counts with a spark (a `hit` event; `ring` reads chapter 1's `RINGS`).
  - Its lit time drains only while Dora is within 60 m of it. Through a dark arch doesn't count (a toast says so), and it lights again after 3 s.
  - There is no fail: a dark arch just costs time.
- **7.2:** the gifts are plain state (`orchardOf(g).gifts`), not drones. Kaki's riders tip them from 26 m over the pavement in front of ION Orchard.
  - Catching is passive: fly into one, or under it in its column of light. Several can be carried at once (`g.carrying`), and all of them drop in when Dora flies over the basket (6 m across and 9 m up with help on; 4.5 m and 7 m off).
  - A gift drifts down at 0.5 m/s while Dora is more than 30 m off, so it waits while she takes the others over.
  - A gift that lands breaks. When too few are left to make the target, it's "Try again".
  - The basket is at (-545, 0, -297), clear of Orchard station's landing reach and of Ngee Ann City's podium.
- **7.3:** the riders are drones tagged `rider`, hiding in the Istana lawn's green line (centre (-425, -362), r 26 m).
  - Inside the line, blasts and rockets fizzle (they are removed after the engine fires them, as J can't be blocked first). A rider beaten inside is put back to 1 hp.
  - Pulled past the line on the beam, a rider is dazed (`stun`): the tow lets go, and J downs it. Let go inside, it drifts home at 3 m/s.
  - No landing pad was added on the lawn: landing on one would drop the beam.
- **7.4:** the ribbon-mech is wrapped round the giant Christmas tree in front of Ngee Ann City (-560, -293), its cab at 25 m and its bulbs at 31 m. It turns slowly to face Dora.
  - The two bulbs are drones tagged `bulb` (hp 99, so they never die). They glow only between bands. A hit bulb pings and goes into the `'defeat'` state, so the aim moves to the other one, and the window opens. Both inside the window unwraps a layer, then a safe 1.5 s pause. The window runs out: the bulb dims, with a toast.
  - Each layer starts with a band (after the dock and after each pause), then the bulbs glow until the next band. A band never starts while a window is open.
  - **Double hits count:** Enzo's blast splash (5 m) and the charged beam can hit both bulbs (5.5 m apart) at once, and one rocket volley locks both. That unwraps a layer in one go, by design: the card offers U for it.
  - The knock-out line is "The ribbon-mech's red band knocked you out of the sky."
  - Its solid is a cylinder round the body while it is up.
- Every tick, the drones, blasts and rockets are rounded to the millimetre.

## Numbers (bots)

`tests/skyline-ch-orchard.mjs`, 5 seeds each:

| Bot | Help on | Help off |
| --- | --- | --- |
| casual | 5/5, 144 to 146 s (stages 22/37/22/20) | 5/5, 133 to 134 s |
| steady | 5/5, 121 to 126 s | 5/5, 118 to 119 s |

- **Never dodging the band** (the ribbon-mech alone, 5 seeds, `RECKLESS`):
  - Help on: wins 5/5 with no knock-out (lowest energy 4 of 7).
  - Help off: knocked out on every seed (16 times in 5 minutes; it never wins).
- **First-timer model:** 100 seeds at 12, 20 and 28-tick lag. A clear counts only on the first try, without a knock-out, and within 2 minutes.

  | Stage | Help on | Help off |
  | --- | --- | --- |
  | 7.1 | 100/100 (33 to 36 s) | 100/100 (43 to 45 s) |
  | 7.2 | 100/100 (39 to 41 s) | 100/100 (34 to 36 s) |
  | 7.3 | 100, 100, 97 (22 to 24 s) | 100, 100, 99 (25 to 27 s) |
  | 7.4 | 100/100 (20 to 21 s) | 100/100 (20 to 22 s) |

  Read these as the gardens notes say: the model is `orchardBot` seeing only what the chase camera shows, `lag` ticks late, with the page's turn easing. It never misreads what a stage asks for.

## For the other packets

- **S (scene):**
  - The base scene draws the bulbs and the lawn riders as stock drones. The drawer also draws the bulbs (glowing spheres on the booms), so S could skip the `bulb` tag; riders should stay stock drones.
  - The drawer asks for K1's models: `kaki/kaki.glb#kaki-rig`, `kaki/rig-ribbon.glb#ribbon-rig`, `gift-box` and `basket-ring`. `KAKI` in `lib/skyline-city.ts` is still empty, so today each one falls back to a placeholder. **None of the clips has been seen.**
  - The code that plays them is written: the ribbon-mech's body clip (`dock`, `idle`, `windup` on the band's warning, `attack` on its sweep, `hurt` in the pause, `defeat` once) on one mixer, with `ping-1`/`ping-2` when a bulb is hit and `unwrap-3`, `unwrap-2`, `unwrap-1` (clamped, K1's order) as layers come off. A retry stops the part clips. Kaki plays `idle`, `wave` and `zoom-off`.
- **I (integration):**
  - Fill `KAKI` (`kaki`, `rig-ribbon`, `props-story`), then look at chapter 7 again: the rig is placed with its origin at the tree's foot and turned by PI (the glb faces +z), and the bulbs in the rules sit where K2's anchors put them (about ±2.75, 31, 0.9).
  - Two solids in `orchard.glb` are wrong. The Tangs tower stands at the back left of its podium, and the Istana's tower solid sits about 2.5 m too far back (the real tower is at z -406 to -399). The stages keep clear of both.
  - Chapter 7 has no timers.
  - The chapter module imports `BODY_Y`, `DT`, `TPS`, `fwdOf`, `rightOf`, `rng`, `wrap` and `NONE` from `skyline-game`, `ARCHES` and `roadZ` from the district file, and `VERBS` from `skyline-suits`. None of it is circular.
- **The e2e:**
  - It starts the chapter with U's `playChapter(7, stage)` and plays every stage with real keys, muted: W through each lit arch, W into each gift and over the basket, J inside the line (nothing happens), I to pull each rider out then J, and J, J and one U on the bulbs.
  - It teleports to each target, and it holds the band back after the first one has been seen and drawn, so the band's dodge is played only in the engine tests.
  - It imports the chapter, game and drawer modules from the URLs the page loaded (the dev server may add `?t=`), and checks the drawer reads the page's own `orchardOf` state.
