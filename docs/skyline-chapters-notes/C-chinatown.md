# C-chinatown: chapter 3, Lantern night (notes, 05-12-2026)

Packet C-chinatown fills chapter 3 of the Skyline Guardians story. It stays `ready: false`; packet I turns it on through `LIVE`.

## Files

- `lib/skyline-chapter-chinatown.ts`: the four stages, their rules, the chapter's state (`ctState(g)`, a WeakMap per game, rebuilt by `begin`), the on-screen cues (`cues(g)`) and the chapter's own human-delay bot (`chinatownBot`, used by `playChapter` through `rules.bot`). Value imports only from the kit, so `TPS`, `DT`, `BODY_Y` and the shield radius are local copies; the test checks they equal the engine's.
- `lib/skyline-chapter-chinatown-scene.ts`: the drawer.
- `tests/skyline-ch-chinatown.mjs`: data and layout checks, each stage's rules by hand, the human-delay bots, the first-timer model.
- `tests/e2e/skyline-ch-chinatown.mjs`: every stage played in the browser, muted, with real keys.
- `tests/skyline-chapters-print.mjs`: the 8 `chinatown` rows in `PRINTS`. The x86 CI and an arm64 Mac differ in the last bits of `Math.sin`, `Math.cos` and `Math.hypot`, so each tick the rules round to the millimetre the drones, the bolts and pellets, and the hero's blasts (`g.shots`, whose `miss` events carry where they ended).

## Skies

3.1 is `golden` (the design's "golden hour", "before dark"); 3.2 to 3.4 are `dusk`, the approved dusk sky. Both are in `SKIES` already.

## The stages (help on / help off)

| # | Stage | New idea | Numbers |
| --- | --- | --- | --- |
| 3.1 | Hang them back | Deliver mid-air, without landing | Crate on Pagoda Street at (-232, 1.4, 8), pick-up within 4 m. Hooks at 9 m along the street, alternating sides: 5 with reach 3 m / 6 with reach 2 m (measured from the lantern, which hangs 1 m off the hero). One gold hook at a time, in order. Untimed |
| 3.2 | Firecracker foam | Hold K for a bubble shield (lent here) | Guard ring at (-244, 8, 8), Mdm Lim's stall behind it to the east; three riders 14 m down the street with shells (blasts glance off). Block 5, pellet 9 m/s, glow 72 ticks (1.2 s), a hit is a harmless splat / block 7, 12 m/s, 48 ticks (0.8 s), a hit costs 1 energy. Riders only throw while the hero is within 8.5 m (across) of the guard ring (the beacon catches a hero within 8 m); out of it the line calls them back |
| 3.3 | Maxwell lunch guard | Defend a meter over time | 2 riders at a time, 40 s to fill per perched rider / 3 at a time, 28 s. Riders have 1 hp, fly in at 5 m/s from 30 m out, one every 2.5 s at most. Survive 90 s (counted up on `stageT`; the stage has no `timer`, since a timer running out fails a stage). A full meter fails |
| 3.4 | Boss: the Pinnacle locker | Bounce its bolts back with the shield | Locker box x -235..-219, y 50..62, z 159..164 (the rig's size) on the top sky bridge, east of the Pinnacle pad; doors on its north face. 3 doors, hp 3, a bolt every 4 s (glow 1.2 s, 18 m/s) / 4 doors, hp 4, every 3 s (glow 0.8 s, 20 m/s). A bounced bolt flies home and opens its door for 8 s / 6 s; a door that shuts keeps its damage. 2 s / 1.5 s of quiet after each door. After the last door Kaki pops out (150 ticks) and the chapter is won |

The lent shield gets a chapter top-up while it is down (25 / 15 power a second) and a refund of 30 per block or bounce, so a first-timer is never left without power.

"A player who never dodges" for the boss: the locker only opens to bounced bolts, so a player who never raises the shield cannot open it and is knocked out (`RECKLESS`, checked both ways).

## Results (`node tests/skyline-ch-chinatown.mjs`)

- Human-delay bots, casual and steady, help on and off, seeds 1 to 5: all 20 runs clear all four stages with no retries (about 175 s help on, 190 s off).
- First-timer model, 100 runs per stage and help setting, lags 12/20/28 ticks, half holding K on the red glow and half only once the thing is thrown. A pass is clearing the stage first try (no fail, no KO) within 180 s (3.1, 3.4), 150 s (3.2), 100 s (3.3). Thresholds 90 (help on) and 70 (help off).

| Stage | Help on | Help off |
| --- | --- | --- |
| 3.1 Hang them back | 100 | 78 |
| 3.2 Firecracker foam | 100 | 100 |
| 3.3 Maxwell lunch guard | 99 | 99 |
| 3.4 The Pinnacle locker | 100 | 100 |

## Art: K1's models, with placeholders

The drawer asks `ctx.model` for K1's models and falls back to simple shapes while it returns nothing (the scene loads them once packet I fills `KAKI` in `lib/skyline-city.ts`):

- `kaki/kaki.glb#kaki-rig`: Kaki in the locker's cab, `idle`, then `pop-out` and `zoom-off` when the last door is emptied. The placeholder is a round drone head with a screen face on an orange bag, moved by the drawer instead.
- `kaki/rig-locker.glb#locker-rig`: placed at its base centre and turned to face north. `idle` runs; `windup-i` when the cannon over door i glows, `fire-i` when it fires, `open-i` when a bounced bolt opens it, `defeat` at the end. Turned round, the rig's `door.1` (local x -5.4) is at world x +5.4, so game door i (west to east) is the rig's door 4 - i: help on uses rig doors 4, 3 and 2. The cannon glows move onto the rig's `muzzle.N` anchors. On a retried boss stage the mixers stop every clip and start `idle` again. The locker's solid box is the rig's size (16 x 5 x 12 m). The placeholder is an orange box with drawn doors and cannons.
- `lantern` and `foam-pellet` from `props-story.glb`. The hooks hang on lines across the street, so they stay drawer shapes (K1's `lantern-hook` is a wall bracket).

None of the real models could be seen in a browser yet, since `KAKI` is still empty. Packet I should look at 3.4 once it lists them: the door mapping, Kaki on the cab's `dock` anchor (the drawer puts Kaki there when the rig is drawn), and the cannon glows on the muzzles. The cannon glows, bolts (red, teal once bounced), the open-door glow, the guard ring, the stall and the perched riders' orange glow are drawer shapes and stay.

## E2E

`tests/e2e/skyline-ch-chinatown.mjs` starts the chapter with packet U's hook `window.__skyline().playChapter(3)` (the chapter is not in `LIVE`) and flies the whole chapter with real keys, muted: the chapter card, off Chinatown station into each beacon, every stage card, then each stage's action (crate and hooks; K on the red glow; J at the riders; K to bounce the bolts and J at the open doors), to the results card ("Chinatown is safe!"). 3.3's 90 s lunch rush is sped up once three riders are blasted with real keys (the clock moved to 88 s). Every card and the HUD pass the 4.5:1 contrast check.

The test reads the chapter's state through the page's own instance of the module (the dev server adds a `?t=` stamp after an edit, so it looks the URL up from the loaded resources). The scene (packet S) mounts the drawer, so the screenshots show it; a second copy also runs against the live game into a stand-in root, so the test can check its frames throw nothing and that it placed its pieces. Kaki's GLBs (K1) are not in yet, so `ctx.model('kaki')` and the rest return null and the placeholders draw.
