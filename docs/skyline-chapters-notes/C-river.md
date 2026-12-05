# Packet C-river: chapter 2, Up the river

Notes from the packet that built chapter 2 (06-12-2026). The design is `docs/skyline-chapters.md`, "Chapter 2".

## What was built

- `lib/skyline-chapter-river.ts`: the four stages, their numbers, the chapter's state (`riverOf(g)`) and its bot (`riverBot`).
- `lib/skyline-chapter-river-scene.ts`: the drawer (`SCENE`), drawn by the scene through `drawerFor` since packet S.
- `tests/skyline-ch-river.mjs`: layout, each stage's idea, the bots, the boss rule, the first-timer model.
- `tests/e2e/skyline-ch-river.mjs`: each stage played in the browser, muted, with real keys, started with packet U's
  `playChapter(2, s)` hook.
- The chapter's rows in `tests/skyline-chapters-print.mjs`.

The chapter is not in `LIVE`.

| Stage | Idea | Help on | Help off |
| --- | --- | --- | --- |
| 2.1 Bumboat escort | stay inside a moving ring; out of it the boat stops and honks | ring 25 m, boat 4 m/s | ring 15 m, boat 5 m/s |
| 2.2 Return to sender | blast a carrier, catch the cooler it drops in its column of light, land it on the Clarke Quay rooftop | 4 coolers, fall 3 m/s (0.8 while you are over 22 m away), column r 9 m (14 below, 6 above), catch 6.5 m | 5 coolers, 4.5 m/s (1.2 far off), r 6 m (9/4), catch 4.5 m |
| 2.3 Rider rush | riders arrive 36 m behind you; turn to the red pips | 8 riders, 2 at once, 1 hit each | 10 riders, 2 at once, 1 hit each (and the kit's quicker dash) |
| 2.4 Tug-locker (boss) | only the hatch on its back takes hits; the tug turns to keep its bow on you; red-column water arcs | 12 hits, turns 0.3 rad/s, 2.5 s warning, 4.5 s between arcs | 20 hits, 0.5 rad/s, 1.4 s warning, 2.8 s between |

No stage has a timer and none lends a power. The boss pauses 1.5 s at two thirds and one third with a Kaki line,
and holds still while it aims an arc and for 0.67 s after (the hatch's chance, if you dodged).

A cooler drifts down slowly until you are within 22 m: a carrier blasted from across the river (blasts carry far)
left the first-timer model 60 m off with 5 s to cover it. The arc's strike is sent as `strike` with `a: 'sweep'`
(the page's water hiss); `slam` made the scene look for chapter 1's crane-mech. No `ring` events are raised.

## Definitions the tests use

- **First try** (first-timer model): 2.1, the boat home within 150 s; 2.2, every cooler caught on its first fall (no
  splash); 2.3 and 2.4, no knock-out. All within four minutes.
- **Never dodges** (the boss rule): `RECKLESS` from `lib/skyline-ai.ts`, which the river bot reads as "never sidesteps
  a red column, never strafes away from a rider". It still circles to the hatch, since that is the stage's idea.

## Numbers measured

From `node tests/skyline-ch-river.mjs` (75 checks, about 4.5 minutes on a loaded Mac):

- **Bots, 5 seeds, all won with no retries.** Help on: casual 168 s (per stage 54/53/11/29), steady 145 s.
  Help off: casual 185 s (44/66/14/40), steady 156 s.
- **Never dodging the tug:** help on won 5 of 5; help off knocked out on 4 of 5 seeds.
- **First-timer model, first try out of 100, at lags 12/20/28 ticks:**

| Stage | Help on | Help off |
| --- | --- | --- |
| 2.1 Bumboat escort | 100/100/100 | 100/100/100 |
| 2.2 Return to sender | 100/100/100 | 100/100/100 |
| 2.3 Rider rush | 100/100/100 | 97/92/79 |
| 2.4 Tug-locker | 100/100/100 | 100/100/100 |

The model turns the way people do: one turn about the size the late view asks for, then a wait for the view to catch
up. Holding a turn key until the late view lines up made it circle a falling cooler 10 m off and never close in.
`node tests/skyline-ch-river.mjs --stage n --seeds k` runs one stage's model only, for tuning.

## For other packets

- **S (scene):** the drawer shows in the browser (the tug, Kaki in its cab, the towed boats, the ring). The carriers,
  riders and the hatch are still the stock drone; the hatch drone sits on the tug's stern at `hatchAt(yaw)`. The
  scene's `strike`/`slam` handler reads `g.boss!` and throws in a chapter without a crane-mech: worth a guard.
- **U (page):** the e2e uses `playChapter(2, s)`. It imports the chapter module from the URL the page loaded it from
  (Vite may add a `?t=` query), or `riverOf(g)` reads a second copy of the module and finds nothing.
- **K1 (art) and I:** the drawer asks for `kaki/rig-tug.glb#tug-rig` and `kaki/kaki.glb#kaki-rig` (turned half round,
  since the glbs face +z and the game's forward is -z, and played on a mixer: the tug's `dock`, `idle`, `windup`,
  `defeat`; Kaki's `idle`, `wave` in the boss's pauses, `zoom-off` as the tug sinks), and the props `cooler` and
  `bumboat-tag`. They load once packet I lists the glbs in `KAKI`; until then plain-shape placeholders with the names
  `rig-tug`, `kaki`, `cooler`, `bumboat-tag` stand in. With the real tug, Kaki's face is its cab screen, so the separate
  Kaki only shows as it pops out. Kaki's face atlas is not driven yet (the screen shows the default happy cell).
- **Everyone (fingerprints):** CI on Linux x86 hashed the river runs differently from the arm64 Mac: the trig in drone
  and blast positions differs in the last bit, and `hit` and `miss` events carry those positions. The chapter's tick
  now rounds every drone's position and every blast's position and speed to the millimetre (`um`). The blast's speed
  matters because a `miss` is reported after its last, unrounded step.
