# Packet C-sentosa: chapter 6, Island hop (06-12-2026)

Files:

- `lib/skyline-chapter-sentosa.ts`: the stages, the rules, `view()` and the bot (`sentosaBot`).
- `lib/skyline-chapter-sentosa-scene.ts`: the drawer.
- `tests/skyline-ch-sentosa.mjs`
- `tests/e2e/skyline-ch-sentosa.mjs`
- chapter 6's rows in `PRINTS` in `tests/skyline-chapters-print.mjs`

The chapter is not in `LIVE`. Kaki's order: "1 × Universal Studios globe, gift-wrapped. Pickup: Sentosa."

## The stages

No stage has a timer. The tractor beam is lent from 6.1 with `g.lend` (chapter 4 taught it), and the rockets in 6.4
(chapter 5 taught them), so neither is marked trained here. Only the dash is the spec's `lends` (6.2).

| Stage | New idea | Help on | Help off |
| --- | --- | --- | --- |
| 6.1 Cable car tow | tow along a line | beam takes hold within 30 m | 20 m |
| 6.2 Globe guard (lends the **dash**) | tap X to dash through a line | 3 lines of 3 riders, stunned 6 s, the arrow says "dash" within 5 m of its start | 3 lines of 4, stunned 3.5 s, 4 m |
| 6.3 Siloso breeze | wind pushes you | 4 kites, reach 4 m; gusts 2 m/s, 3 s on, 5 s off | reach 3 m; 3.5 m/s, 4 s on, 4 s off |
| 6.4 Boss: the globe-lifter | a boss that travels | 4 pods (5 hp, blasts work), 5 m/s; cannon from 4 s in, every 4.5 s, 1.8 s warning, aimed at you; globe falls 3 m/s, catch 6 m from its skin | 6 armoured pods (12 hp, rockets crack them), 6 m/s; from 1.5 s in, every 2.3 s, 1.2 s warning, aimed where you are heading; falls 4.5 m/s, catch 4 m |

- **6.1:** the jammed cabin is a drone tagged `cabin`, hanging under the Mount Faber Line's outbound cable (2 m aside,
  3 m down) between the HarbourFront tower and Sentosa station at Imbiah, stuck at 22% of the span.
  - The engine's beam holds it, Gardens-style: the chapter refunds the beam's drain, keeps the drone at 999 hp, and
    re-seats it on the cable every tick. Out of reach it wears a `shell` so the engine's beam skips it (the "Zing"
    `deflect` is scrubbed).
  - While held, the hero covers a third of each move (15 m/s becomes 5), and the cabin slides toward the point on the
    cable level with the hero, 4 m behind, at most 5 m/s, and only on towards Sentosa (a ratchet). Let go and it stops.
    The hero is kept 3.4 m off it. It docks at 90% (`deliver` on `imbiah`, then `clear`).
- **6.2:** the riders are drones tagged `rider`, in three lines tangent to the globe 17 m out, 12 m up, 2.8 m apart.
  - They are armoured unless stunned. The engine's `armor` events off them are swapped for `miss` (the page would say
    "needs rockets"), with the chapter's own throttled toast "Bounced off! Dash through them first: tap X".
  - A dash stuns them (the engine's 3 s is replaced by the chapter's time), and a stunned rider falls to one blast.
  - The gold arrow runs along the first line with a rider up; its start is 3 m before the first rider.
- **6.3:** the kites are in the palms of Siloso Beach (palms 27, 21, 11 and 4 of the district's line, z 478, 9.5 m up),
  east to west. Flying into the bright one frees it (`catch`, `carrying`); landing on `siloso-lifeguard` hands it back
  (`deliver`). A gust from the sea pushes a flying hero north, slanting east and west by turns, only into free space,
  never turning them; the goal line starts "Gust from the sea: lean into it!" while it blows.
- **6.4:** the lifter flies `LIFT_PATH`: it starts 42 m up over the plinth (it has already lifted the globe), then over Imbiah, along the Sentosa Line to Siloso Point and out to
  the sea edge, then back and forth. Its pods are drones tagged `pod` at the rig's pod offsets (rig frame: x right, z
  front), turned with the lifter.
  - Safe pauses of 1.5 s (the lifter slows and wobbles) at a third and two thirds of the pods, with a `phase` event and a
    Kaki line.
  - The confetti cannon is a red column at the hero (with help off, where the hero will be at the strike if they keep
    their speed and heading), only within 70 m. Its events are `windup`/`strike` with `a: 'sweep'` (see below).
  - When the last pod pops, the globe drops (a drone tagged `globe`). Holding the beam on it within the catch reach
    catches it (sticky: it then hangs 10 m under the hero), and landing on the plinth sets it home (`deliver`, `clear`).
    Landing on any other pad with it (Sentosa station is on the way) does nothing but say "Not this roof: Space to take
    off, then fly the globe to its gold plinth".
  - The plinth pad `uss-plinth` is story-only, through `rules.pads`: (-262, 3, 341.5), r 2.5, the plinth's south rim, so
    the hero stands beside the globe once it is back, not inside it.
  - The district's globe ball solid (the `cap` at (-262, 335)) is out of this game's solids in 6.4 only, Kallang-style
    (`baseSolids` cast), and back for the other stages and on the win.
  - The knock-out line is "The globe-lifter's confetti cannon knocked you out of the sky."
- Every moved drone, every blast (position and speed), every push the chapter gives the hero (the wind, the tow) and
  every facing it sets is rounded to the millimetre, for the same events on every CPU. The first CI run moved
  `sentosa steady off 2` without that on the hero pushes and the rider lines.

## Numbers (bots)

`tests/skyline-ch-sentosa.mjs`, 5 seeds each, the whole chapter:

| Bot | Help on | Help off |
| --- | --- | --- |
| casual | 5/5, 142 to 147 s (stages 30/15/33/23) | 5/5, 155 to 159 s (29/16/35/36) |
| steady | 5/5, 117 to 119 s (29/12/30/18) | 5/5, 127 to 134 s (29/13/32/28) |

No knock-outs. Never dodging the cannon (`RECKLESS`, the boss alone): help on wins 5/5 (lowest energy 5 or 6 of 7);
help off is knocked out on 1 seed of 5 (twice) and ends the other 4 on 1 energy of 5. In those runs the lifter flies 66 to 80 m
from where it starts with help on (to about Imbiah) and 109 to 138 m with help off (onto the Sentosa Line) before its
pods are gone.

First-timer model (100 seeds, lag 12/20/28 ticks), cleared first try inside two minutes:

| Stage | Help on | Help off |
| --- | --- | --- |
| 6.1 | 100, 100, 100 | 100, 100, 100 |
| 6.2 | 100, 100, 100 | 100, 100, 100 |
| 6.3 | 100, 100, 100 | 100, 100, 100 |
| 6.4 | 100, 100, 99 (28 to 29 s) | 80, 98, 100 (36 to 38 s) |

The quickest first-timer with help off does worst on the boss: they chase the pods hardest, and the cannon aims where
they are heading.

## Drawing

The drawer puts up: the red jammed cabin round the `cabin` drone, and a gold dock ring at Sentosa station on the cable;
the gold arrow; the kites, the carried one on its string, the freed ones flying over the lifeguard tower, the tower's
teal ring while carrying, and wind streaks while a gust blows; the lifter with Kaki in its cab, the red column, the
dropped globe round the `globe` drone, the beam's line to it, the plinth's gold ring, and Kaki zooming off north after
the win. While the lifter has the globe (6.4), the district's own `uss-globe` LOD is hidden, and shown again after.

Models: `kaki/kaki.glb#kaki-rig` and `kaki/rig-lifter.glb#lifter-rig` (and its `globe-gift`), with placeholders until
`KAKI` lists them. They are placed still, with no clips played (as Gardens'). Popped pods, and pods 5 and 6 with help on,
have their `pod.i` bone scaled to nothing; `globe-gift` is hidden on the rig once the globe drops.

## For packet I

- **KAKI:** list the files by bare name, `'kaki'` and `'rig-lifter'`: `kaki()` loads `kaki/${n}` and `file()` adds
  `.glb` itself, so `'kaki.glb'` asks for `kaki.glb.glb` and 404s (quietly: the Kaki files are optional). With
  `['kaki', 'rig-lifter']` in a local, uncommitted run, the real Kaki and lifter drew in the e2e: the pod drones sit on
  the rig's pods, the gift-wrapped globe drops from it, and Kaki rides the cab. Pods 5 and 6 hiding with help on was
  not looked at closely.
- **Drone tags:** the base scene draws every drone. The `cabin` and the `globe` are drones too; each is hidden inside the
  prop drawn round it, but the scene should skip those two tags (as Gardens' `crate`, `pin`, `core`). `rider` and `pod`
  are meant to be drawn as SwarmCo drones.
- **Solid swap:** 6.4 takes the globe's `cap` solid out of `baseSolids` (Kallang's cast). If `ChapterGame` gets a proper
  hook for this, move it there.
- **The scene's `strike`/`slam`** handler reads `g.boss!`, so the cannon uses `a: 'sweep'` for its `windup`/`strike`
  events. Change it back to `'slam'` if that handler gets a guard.
- **Page pops:** a `deflect` event pops "Zing! A charged shell: hold K", and an `armor` one "Clang! That shell needs
  rockets (U)". The chapter scrubs both where they would mislead. The e2e checks neither shows in 6.2.
- Dash stays lent in 6.3 and 6.4 (the lend is cumulative), which is harmless.
