# Packet C-changi: chapter 9, Wheels up

Notes from the packet that built chapter 9 (06-12-2026). The design is `docs/skyline-chapters.md`, "Chapter 9".

## What was built

- `lib/skyline-chapter-changi.ts`: the four stages, their numbers, the chapter's state (`changiOf(g)`), the chapter's
  MRT hop (`rides`, `rideTo`) and its bot (`changiBot`).
- `lib/skyline-chapter-changi-scene.ts`: the drawer (`SCENE`).
- `tests/skyline-ch-changi.mjs`: the layout, each stage's idea, the bots, the boss rule, the first-timer model, and a
  wording check (no "the end" or "finale").
- `tests/e2e/skyline-ch-changi.mjs`: each stage played in the browser, muted, with real keys, started with packet U's
  `playChapter(9, s)` hook, ending on the results card.
- The chapter's rows in `tests/skyline-chapters-print.mjs`.

The chapter is not in `LIVE`. Kaki opens with "Order placed! 1 × Rain Vortex, bottled. Then: wheels up." No Kaki line
has an emoji.

| Stage | Idea | Help on | Help off |
| --- | --- | --- | --- |
| 9.1 Real deliveries | tell friend from foe: blast only the red-tagged riders among the green-bagged real deliveries at East Coast Lagoon | 6 riders (3 up at once), 4 real deliveries, a wrong hit costs nothing, 180 s; the aim never locks onto a real delivery | 8 riders (3 at once), 6 real deliveries, a wrong hit costs 5 s, 120 s; the aim takes either |
| 9.2 Next stop: Changi Airport | the MRT hop: land on Marine Parade station, stay on the platform, ride to Changi Airport | doors close after 1.5 s, the ride takes 3 s (`RIDE_T`) | the same |
| 9.3 Into Jewel | fly inside a building: over the glass, down through the oculus (gold ring r 9) or in at the west door, land on Canopy Park | none | none |
| 9.4 Vortex bottler (boss) | a pull towards the boss: the funnel pulls the hero towards its mouth; shut the glowing valve (one glows at a time and the glow moves round the rim), then blast Kaki's cab | pull 2 m/s, gulp ×3 for 1.5 s after a 2.5 s warning, 7 s between; 4 valves of 3 hits, the glow moves every 6 s; cab 8 hits | pull 3 m/s, gulp ×4 for 3 s after a 1.5 s warning, 2.5 s between; 6 valves of 5 hits, the glow moves every 4 s; cab 14 hits |

At 9.4 the gulp is a `windup` and then a `strike`, both with `a: 'sweep'`. Within 6.5 m of the mouth the hero takes a
hit and is spat out to 16 m. Kaki shuts the cab while the funnel gulps: it gets `armour`, so a blast clangs and the
page's "Clang! Its cab is shut" line shows. There is a 1.5 s safe pause after the last valve and at half the cab's
hits. A knock-out reads "The bottler's funnel gulped you out of the sky."

## Results

Help on and off, casual and steady bots, 5 seeds:

- Every run cleared all four stages with no retries.
- Per stage, help on: 8–9 s / 9–10 s / 9–11 s / 12–15 s.
- Per stage, help off: 14–19 s / 9–10 s / 9–11 s / 29–37 s.

The never-dodging player (`RECKLESS`) at 9.4:

- With help on it won 5 of 5, with no knock-outs.
- With help off it was knocked out on 4 of 5 seeds.

The first-timer model (100 seeds, lag 12, 20 and 28 ticks) cleared every stage on its first try in 100 of 100 runs,
help on and help off.

| Stage | Average time, help on | Average time, help off |
| --- | --- | --- |
| 9.1 | 9–11 s | 21–23 s |
| 9.2 | 9–10 s | 9–10 s |
| 9.3 | 11–13 s | 11–13 s |
| 9.4 | 21–33 s | 63–79 s |

The muted e2e passed (70 checks). Headless Chromium on the Mac ran 61 fps inside Jewel.

## For packet U (page)

- **9.2's ride card.** The page draws the ride card only for Free Flight: four `g instanceof FreeFlight` checks in
  `app/skyline/page.tsx`, around the `ride` events, the HUD card, the card keys and the click. So `MRT_ON` is not the
  switch, and flipping it would not show the card in a chapter.
- **What the chapter does instead.** It raises Free Flight's own `ride` events (`open`, `go`, `arrive`, `cancel`), so
  the chime and whoosh play. It boards by itself after 1.5 s on the platform, with a "Doors closing" meter and the goal
  line.
- **To show the card,** widen those checks to a `ChapterGame` whose chapter exports `rides(g)` (the only station:
  `changi-airport-mrt`) and `rideTo(g, id)`, and read the hop from `changiOf(g).hop`. `rideTo` boards at once.
- **Edge pips** show for the real delivery drones too (`dronePips` shows every drone). A pip that skipped `tag:
  'friend'` would match the "leave them" rule.
- **Landing through the glass** and the pad cue over Jewel's glass: see packet S below.

## For packet S (scene)

- **Drones drawn twice.** Every drone is drawn as the stock SwarmCo drone, so the valve and cab drones (`tag: 'valve'`
  and `'cab'`) hover as drones on the bottler's rim, with the drawer's glow on the lit valve. Skipping the stock draw for
  those two tags would leave only the rig's own valves and cab.
- **Landing through the glass** (page and engine, so for U and I too). Landing does not collide, so a hero on Jewel's glass above Canopy Park sees "Hold to
  land: Canopy Park" and can land through the glass. A pad under a shell could be skipped by `padUnder` and `padCue`
  while the hero is outside the shell.

## For packet I (integration)

- **Kaki's rigs.** `KAKI` in `lib/skyline-city.ts` is empty, so `kaki/kaki.glb#kaki-rig` and
  `kaki/rig-bottler.glb#bottler-rig` come back null and placeholders stand in. The rig code path in the drawer has not
  been seen working:
  - body clips go on one action;
  - `shut-i` goes on its own clamped action;
  - help on, `shut-5` and `shut-6` are set to their end at load.

  Look at it once the glbs are listed.
- **The vortex water.** The drawer finds the `vortex-water` material's map in the scene and scrolls it: up while the
  funnel drinks, down once the bottler is beaten. It puts the offset back on dispose.
- **The win line.** After the win, the goal line and results card read "East Coast Park is safe!" (the chapter's
  district). "Jewel Changi is safe!" may read better for this chapter.
- **The ending.** It plays from the bottler going down: Kaki pops out, blinks, zooms up through the oculus and onto a
  cargo jet on the runway (x 1157), and the jet climbs out east. The results card comes up 2.5 s in, over most of it.
  Holding the card a few seconds longer for chapter 9 would show the jet leave. The page then shows "Chapter 10: coming
  soon. Kaki will be back." Nothing says "the end".
- **The CHANGELOG entry** for chapter 9 is yours, with the move into `LIVE`.
