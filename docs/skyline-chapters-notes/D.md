# Packet D notes: the five new districts' data (06-12-2026)

All five districts are laid out in `lib/skyline-district-{sentosa,orchard,rochor,eastcoast,changi}.ts`. Every one is still `ready: false`. Each `tests/skyline-district-<id>.mjs` turns its district on in its own process, before the engine loads, and checks:

- the layout: no overlaps, pads on roofs, hoops 6 m clear, tokens in open air, a call or loop within 80 m everywhere, and the station on land, away from the soft edge and landable;
- the node, `-lod1` and tile names against the design;
- that the pinned list prefixes and two story fingerprints don't change;
- that the tokens save at `TOKEN_BASE`;
- that the human-delay bots clear the course with a run-up and every event kind, from anywhere over the district (as `tests/skyline-bot.mjs` does).

The Changi test also runs all five in play at once in a child process. It checks unique pad and station ids city-wide, that no district's solids are inside another's, and that the token keys run from 70 to 119.

Run with all five districts on, everything below passed:

- `tests/skyline.mjs`;
- `tests/skyline-print.mjs`, with all 10 runs unchanged;
- `tests/skyline-bot.mjs` (15 seeds);
- `tests/skyline-story.mjs`.

## Pars (1.2 times the casual bot's help-off time)

| District | Course | Design par | Par | Casual, help off |
| --- | --- | ---: | ---: | ---: |
| Sentosa | Cable car glide | 26 | 34 | 28.1 s |
| Orchard | Christmas light-up run | 24 | 24 | 19.7 s |
| `rochor` | Kampong Glam lanes | 22 | 43 | 35.9 s |
| East Coast | Coast cruise | 26 | 31 | 25.1 s |
| Changi | Vortex dive | 20 | 38 | 31.5 s |

## Where the data differs from the design, and why

### Sentosa

- **HarbourFront station** is at (-380, 4, 195), 10 m north of the design's spot, because the `LAND` coast at x -380 is at z 200. The gate is (-380, 14, 196) and faces south (`PI`).
- **VivoCity** is 2 m south of its design spot (z 202..228), clear of the station canopy.
- **The globe's ball** is a capsule 1 m long (y 8.5 to 9.5, r 5). A `cap` whose two ends are the same point divides by zero in `pushOut` and counts as hit everywhere.
- **The crystal canopy** is at (-236, 382), 11 m west and 2 m south of the design's spot, so it clears the Hard Rock's walls.
- **The beach huts and the lifeguard tower** have small box solids.
- **Pads added:** a VivoCity roof pad, so the cable tower's and cabin's calls have a pad within 70 m.
- **Stalls added:** Food Republic at VivoCity (the building itself) and Coastes on Siloso Beach. With only Malaysian Food Street, a raid could be called 300 m away, and with help off the drones got away before the hero arrived. Malaysian Food Street moved to x -250..-232, z 412..420, off the canopy.
- **Calls and loops:** a fall at Sentosa station on Imbiah, and extra loops so a call is within 80 m everywhere.

### Orchard Road

- **Orchard station** is at (-575, 4, -293), beside the Christmas tree. The design's spot (-560, -300) is inside the tree's lowest ring, and the plaza between the road and Ngee Ann City is too narrow next to the tree. The gate is (-575, 14, -293), facing west down the road (`PI / 2`).
- **Paragon and Wisma Atria** are 2 m east and 2 m west of their design spots, so they don't share a wall with Ngee Ann City.
- **Stall added:** Food Republic at Wisma Atria (the building itself), for raids at the belt's west end.
- **The Istana lawn story pad** (-425, 0.3, -380, r 6) is not in `pads`, because it isn't a rooftop. Chapter 7.3 adds it. Raintrees ring it, leaving it clear.

### Little India and Kampong Glam (`rochor`)

The design's streets ran through its own rows:

- Victoria Street at x -30 ran through Haji Lane's rows.
- The Bussorah Street palms at x -10 ran through Haji Lane.
- Serangoon Road's diagonal ran through Tekka.
- An 8 m lane can't hold hoops 6 m clear at 7 m up.

So the landmarks stay where the design puts them, and the streets moved:

- **Victoria Street** is at x -90.
- **Haji Lane** has ten mural units a side, x -84..-24, with its lane 13 m wide and centred on z -358. The `haji-lane` pad is at (-50, 12, -370).
- **Arab Street** has eight units a side, x -84..-36, either side of a 13 m street at z -400.
- **Serangoon Road** runs from (-110, -440) to (-340, -475), between the Indian Heritage Centre and Tekka, with four rows set back from it.
- **Tekka** moved 5 m north.
- **The Malay Heritage Centre** is at (30, -475), on the north edge of Kampong Glam Park.

Other changes:

- **The Raffles Hotel** is inside the bounds (x -62..-22, z -216..-194) and is no longer in the gap by the Esplanade. In the gap, the story's blasts from the bay reach its walls (70 m/s for 1.5 s), and one story fingerprint changed. Its pad is (-42, 14, -205).
- **Pads added:** Bugis Junction roof, Malay Heritage Centre roof and the Rochor HDB roof, so every call has a pad within 70 m.
- **Stall added:** Albert Centre (built) by Bugis.
- **The course** keeps at least 40 m off the mosque. No call site or loop is near it.

### East Coast Park

- **The gate** faces south to the sea (`PI`). The stub had 0, which faces north.
- **The HDB slabs** are at z -11..1, with gaps at x 580..700 for the story test fixture's start (600, 14, 0) and rooftop (660, 12, 0).
- **The course hoops** sit just off the waterline (z 138..142), not on the beach line. With them on the beach line, a bot heading for a kite in the palms (z 116) flew through the start hoop and started the course by chance.
- **Bedok Jetty** stays at the design's x 700. Its far end is a wider head, so the jetty-end pad (r 5) stands on deck.
- **Pads added:** two shelter roofs (380, 4, 60) and (740, 4, 60), r 3, for the kites at the strip's ends.
- **Stalls added:** Big Splash, at the park's west end, and Marine Parade Central, by the station.
- **Loops:** 15 in all (the design's three, moved slightly; a row over the slabs at y 45; a row out at sea; and one by the jetty).

### Jewel Changi

- **Jewel's door** is `{ yaw: -PI / 2, w: 16, h: 10 }`. The test checks it with `pushOut`: open on the west, glass elsewhere, oculus open.
- **Forest Valley** is four square rings of boxes, rising 2.5 m a step to 10 m. They are kept 2.5 m inside the glass and open on the west, so the door leads straight in.
- **Every call is outside Jewel.** A chase that starts outside can't find the oculus or the door: the bot bumped the glass for 60 s, and a first-timer would too. So the design's Canopy Park cat is on a jet's tail fin, and the Forest Valley kites are in the raintrees by Terminal 1. Inside Jewel is for the course and chapter 9.
- **Stalls:** the design has none, but with none a raid over Changi goes to Satay by the Bay, 900 m off. I added the Terminal 1 food court (the building itself) and Changi Village Hawker Centre (built), south of Jewel.
- **The course:** the oculus hoop is 4 m above the opening. Then six hoops spiral down 10 m from the Vortex's middle (6 m clear of the water), from 26 m to 8 m, ending on the west side. Then the door, then three hoops round the control tower.

## For other packets

- **Packet I, `tests/skyline.mjs` line 290:** the junk-save check uses token key 99, which is a real `rochor` token once `rochor` is live, so "junk in a save is dropped" fails. Use a key past 119, such as 999. Everything else in that file passes with all five on.
- **Packets S and A, models:** `tests/skyline-models.mjs` checks `props.glb#<look>` for row looks and `props.glb#<kind>` for movers. `props.glb` has no `mural-a` … `mural-f` (Haji Lane and Serangoon rows), `cablecar` (Sentosa), `bike` (East Coast) or `plane` (Changi). The models test will fail for those districts once their glb exists or they go live, until those nodes are added.
- **Packet S:** there is no casuarina tree kind, so East Coast uses palms and raintrees, and `casuarina` is listed in `tex` for the art packet.
- **Packet S:** `uss-ring` (the globe's turning ring) and `cable-cabin` (the cablecar movers) are not placed by a landmark. The scene draws them.
- **Packet S:** Sentosa's cable lines are exported as `FABER_LINE` and `SENTOSA_LINE`, and the scene can draw the cables from them. Orchard exports `ROAD`, `roadZ` and `ARCHES`. `rochor` exports `HAJI_LANE`, `ARAB_STREET` and `SERANGOON`. Changi exports `JEWEL`.
- **Packets C-sentosa and C-orchard:** the story-only pads (the globe plinth rim (-262, 3, 335) r 8, and the Istana lawn (-425, 0.3, -380) r 6) are not in `pads`. Chapter 6.1's cat-on-a-cabin can't be a static Free Flight site, so the Free Flight cat is at a fixed spot under the Mount Faber Line.
- **Packet S or world:** with only Sentosa added, HarbourFront is about 11 m from the haze edge. In the full map it is well inside. The tests measure against `FULL`.
- **The map:** the `LAND` coast at z ~200 puts the design's channel (z 250..300) south of the mainland shore. The Sentosa `water` entry is a 50 m channel centred on z 275.
