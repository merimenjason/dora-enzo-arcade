# Packet C-rochor: chapter 8, Lane colours (06-12-2026)

Files:

- `lib/skyline-chapter-rochor.ts`: the stages, the rules, the bot and the chapter's state (`rochorOf`).
- `lib/skyline-chapter-rochor-scene.ts`: the drawer.
- `tests/skyline-ch-rochor.mjs`
- `tests/e2e/skyline-ch-rochor.mjs`
- chapter 8's rows in `PRINTS` in `tests/skyline-chapters-print.mjs`

The chapter is not in `LIVE`. Value imports come only from the kit. The engine numbers it uses (`TPS`, `BODY_Y`, `BODY_R`, `BLAST_SPEED`, `BEAM_T`, `BLAST_LIFE`) are local copies, and the test checks the exported ones match. The bot (`rochorBot`) is the chapter's own.

## The stages

Every stage is by day and has no countdown: the lunch rush counts up. Stage 1 starts standing on Bugis station.

| Stage | New idea | Help on | Help off |
| --- | --- | --- | --- |
| 8.1 Bunting lane | a low ceiling: stay under the bunting | ceiling 9 m, hoops r 4 | ceiling 8 m, hoops r 3 |
| 8.2 Peekaboo sprayers | targets that hide: wait for one to peek out | 6 riders; rattle 1.7 s, peek 2.5 s, gap 1 s | 8 riders; rattle 1.2 s, peek 1.5 s, gap 0.75 s |
| 8.3 Tekka lunch rush | two places to guard at once | 2 riders at a time, a perched rider fills its side in 40 s, the busy side switches every 25 s | 3 at a time, 28 s, every 20 s |
| 8.4 The spray-mech (boss) | swap heroes to match its colour (Tab) | 15 hits in 3 runs of 5; column warns 2.5 s, sprays 0.67 s, gap 4 s, r 5 | 24 hits in 4 runs of 6; warns 1.6 s, gap 2.8 s, r 5.5 |

- **8.1:** five hoops in order down Haji Lane (z -358), from x -34 to a gold end hoop out at x -92, at y 4.5.
  - The bunting is a ceiling over the lane between the rows (x -84..-26, |z + 358| < 6.5, under the 12 m roofs).
  - Touching it puts you 3 m back towards the lane's east end and 2 m under it. If you came from above, it puts you 3.5 m over it instead. It emits `bump` and does no harm.
  - For 0.5 s after a bounce, pressing on into it just holds you off it.
  - The line says "Stay under the bunting: keep low (C)" whenever you are within 2.2 m of it in the lane.
  - Bounced, the hero is never put in a wall: the test checks this.
  - Each hoop emits `hoop` (the scene sparks at the hero and the sound plays a note).
- **8.2:** water tanks on the north row's roofs (y 12, tops 15.5).
  - One rider at a time rattles its tank, with `windup` `sweep` for the sound. Then it peeks out: a drone tagged `sprayer`, hp 1, exists only while it peeks, with `strike` `sweep`. Then it ducks again (it is removed).
  - A missed rider comes back later in turn. Riders do no harm.
  - The hero watches from over the south row, at (-55, 20, -341).
- **8.3:** riders (drones tagged `luncher`, hp 1) fly in from 30 m away at 5 to 5.5 m/s and perch on the busy side's roof.
  - The sides are Tekka Centre (y 10) and the House of Tan Teng Niah (y 9).
  - The meters `tekka` and `ttn` fill while riders sit on them. The busy side's meter is lit `warn`, and so is any meter at 70% or more.
  - `lunch` counts up to 100 s, which clears the stage. A full meter fails the stage: "The riders cleaned out …".
- **8.4:** the spray-mech hovers at (12, 24, -472), over Kampong Glam Park's north-west corner beside the Malay Heritage Centre.
  - It is 40.6 m from the Sultan Mosque's footprint. The fight is from the west, at (-14, 26, -476), facing east, so the mosque (south) is never behind it.
  - **Why not the park's east side:** the map ends at x 55 up here. Everything east of x 15 is inside the 40 m haze warning, so a fight there would show "Haze ahead: turn back" all the time.
  - **The shield:**
    - It starts in the colour of the hero you are *not*, so the first thing the fight asks for is a Tab.
    - It changes colour only after each run of hits, with a 1.7 s / 1.3 s reel during which nothing gets through. There is no timed flip. So a player who never presses Tab never lands a hit, and the test checks this.
  - **What gets through:**
    - The weak spot is a drone (tagged `mech`) whose hp is reset every tick. Damage that reaches it counts as hits, up to the run's limit.
    - Every blast and rocket is recorded with the hero who fired it (`rochorOf(g).blast`, by id, seen on its first tick).
    - A blast or rocket in the wrong colour, or one fired while it reels or from near the mosque, is taken out of the air 3.6 m short of it. This emits `armor` with no position: the page's positioned `armor` pops Free Flight's "that shell needs rockets". It pops a rate-limited info line: "Clang! Lime shield: only Enzo's blasts get through (Tab)".
    - The drawer sparks where it glanced (`mech.glance`).
    - A charged beam in the right colour counts 2 hits. The tractor can't hold it.
  - **The red column:**
    - It is aimed where the hero is, up to 40 m from the mech, and never south of z -462, so it stays more than 30 m off the mosque.
    - `windup` `sweep`, then `strike` `sweep` (never `slam`).
    - It hurts a hero inside it at any height under 60 m. Knock-out line: "The spray-mech's red column knocked you out. Try again!"
  - **Mosque guard:** a hero within 22 m of the mosque gets no fight. Every blast is turned, the mech holds its spray, and the line says "Not over the Sultan Mosque: fly back over Kampong Glam Park".
  - **The chip:**
    - The meter `tab` reads "Lime shield · Tab: Enzo", lit red (`warn`) while your colour is wrong.
    - Once you match, it reads "Lime shield · Enzo gets through", and its value is the hits left in this run.
    - The goal line says "Lime shield: swap to Enzo (Tab)", and the drawer's sign over the mech says "Tab: Enzo" in Enzo's lime.
  - Its kill emits one `hit` with `boss: true, kill: true`. Then there are 2.5 s of Kaki popping out before `clear`.

## Numbers

`tests/skyline-ch-rochor.mjs`. Bots on 5 seeds each; all win every stage, with no knock-outs:

| Bot | Help on | Help off |
| --- | --- | --- |
| casual | 5/5, 171 s (stages 5/21/100/14) | 5/5, 179 to 181 s (6/23/100/20) |
| steady | 5/5, 158 s (5/21/100/12) | 5/5, 165 s (5/22/100/16) |

- Never pressing Tab (steady, help on, 2 minutes): 0/3 won, 0 hits.
- Never dodging the red column (help off): hurt every run (lowest energy 2, no knock-outs).
- Every winning run swaps heroes at least twice in the boss fight.

First-timer model, cleared first try inside two minutes (100 seeds; lag 12 / 20 / 28 ticks). It sees only what's on screen, eases its turns, drifts upward unless told to keep low, and reads the shield late:

| Stage | Help on | Help off |
| --- | --- | --- |
| 8.1 | 100 / 100 / 100 | 100 / 100 / 100 |
| 8.2 | 100 / 100 / 100 | 100 / 100 / 100 |
| 8.3 | 97 / 99 / 97 | 94 / 100 / 98 |
| 8.4 | 100 / 100 / 100 | 100 / 100 / 100 |

## Seen in the browser

`tests/e2e/skyline-ch-rochor.mjs` (muted, real keys, on port 3616) passes 67 checks. It covers:

- climbing into the bunting until it bumps;
- the hoops;
- J on each peeking sprayer;
- J on the lunch riders;
- J in the wrong colour clanging;
- real Tab mid-fight, more than once, with both heroes' blasts getting through;
- A/D out of the red column;
- the results card "Little India & Kampong Glam is safe!".

The screenshots, looked at, are in `/private/tmp/claude-501/s/138568640129/scratchpad/c-rochor/shots/`. Fixes made after looking:

- **The bunting rendered black.** `rochor.glb#rochor-bunting` drawn as it comes showed black flags. The drawer now gives each of its meshes a two-sided toon material of the same colour, and it reads as coloured flags.
- **The red column didn't show.** It was drawn from the ground up to the nozzle, while the stand-off is above the nozzle, so it was invisible when you were in it. It is now a two-sided column, ground to 60 m. The goal marker for "you are in it" is now at the hero's height, so it no longer says "Lower: hold C".
- **The "Tab: Enzo" sign was enlarged.**

## For other packets

- **S (scene):**
  - The scene draws every blast as the same white `fx-blast` sprite. Chapter 8 needs the colour of whoever fired it, so the drawer adds a tinted orb on each `g.shots` entry: Dora orange, Enzo lime, from `rochorOf(g).blast`. A per-hero blast tint in the scene would make that unneeded.
  - `armor` with no position puffs a spark at chapter 1's `BOSS` (far off in chapter 8, so harmless). `armor` with a position pops "Clang! That shell needs rockets (U)" in the page.
- **I (integration):**
  - `KAKI` needs `rig-spray.glb`, and `kaki.glb` for Kaki. **The rig code path is unseen:** `ctx.model('kaki/rig-spray.glb#spray-rig')` returns null today, so only the placeholder (drum, cans, cage) has been seen.
  - With the rig, the drawer clones its `shield-glow` material once per instance before setting its colour. It plays:
    - `idle`;
    - `windup` and `attack` with the column;
    - `hurt` on hits;
    - `swap-1` on each colour change, setting the colour 0.25 s in;
    - `defeat` at the end.
  - **Check bone weights and watch each clip move** once it loads.
  - `rochor.glb#rochor-bunting` is placed by this drawer only for chapter 8: across Haji Lane at the ceiling's height (9 m or 8 m), yaw 0, at x -80 to -31 every 7 m. Its colour fix above may also be needed wherever packet I places it in Free Flight.
  - The water tanks, the hoops, the busy-side ring and the column are drawer shapes.
- **U (page):**
  - The chip relies on the chapter meter's label carrying the text "Tab: Enzo". It works, but the who-chip still says "Tab swap" for every chapter.
  - In a chapter, a `switch` event pops "Dora: faster boost" or "Enzo: wider blast". That is fine here, but a chapter that wants its own swap line can't replace it.

### Prints on CI's CPU

CI first moved `rochor steady on 2`: the same ticks, but one `miss` differed in the last bit. The bot fired on a late
cue after 8.2 had cleared. While no stage is live the chapter's tick doesn't run, so nothing rounded that blast, and
its start point came from the hero's flight, which differs between ARM and x86. Two fixes: the bot fires only while a
stage is live, and the tick rounds where this step's misses ended. To check prints the way CI does from an ARM Mac,
run the x64 Node under Rosetta: download `node-v22.x-darwin-x64.tar.gz` and run
`arch -x86_64 <that node> tests/skyline-chapters-print.mjs`. All 56 rows pass that way.
