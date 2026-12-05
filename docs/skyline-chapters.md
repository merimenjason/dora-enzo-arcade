# Skyline Guardians: the chapters round (design)

Design only, written 05-12-2026 for the owner's request of the same day ("the map is too restrictive"). No game code yet. Skyline Guardians (`/skyline`) gets four new areas of Singapore and a chaptered story: one chapter per district, 4 or 5 stages each, with a villain moving across the city. The story is **ongoing**, so new chapters can be added later and there is no final ending. The doc is detailed enough for several agents to build it in parallel; section 4 splits the work and says who owns which file.

![The expanded city, with each district's chapter number](ideas/skyline-chapters-map.webp)

*The overview map (`docs/ideas/skyline-chapters-map.webp`), painted by Codex: 1 Marina Bay, 2 Singapore River, 3 Chinatown, 4 Gardens by the Bay, 5 Kallang, 6 Sentosa, 7 Orchard Road, 8 Little India & Kampong Glam, 9 East Coast & Jewel Changi. It is a stylised picture: it shows where things sit relative to each other, not the coordinates. The coordinates are in the tables below.*

## Decisions at a glance

- **Chapter 1 is today's story, untouched.** `SkylineGame` keeps its five `STAGES` and still sets `won` after the crane-mech. Chapters 2 and up run in a new host, `ChapterGame extends SkylineGame` (as `FreeFlight` does), so `new SkylineGame({ seed, assist })` stays the same tick for tick and `tests/skyline-print.mjs` keeps every story hash.
- **Chapter order:** 1 Marina Bay, 2 Singapore River, 3 Chinatown, 4 Gardens by the Bay, 5 Kallang, 6 Sentosa, 7 Orchard Road, 8 Little India & Kampong Glam, 9 East Coast & Jewel Changi. Chapters 2 to 5 use districts whose art already exists, so they can ship while the new districts are still being built.
- **The villain is Kaki**, SwarmCo's cheerful delivery assistant. It "delivers" a district's best-loved thing to SwarmCo HQ in each chapter, and it always gets away to the next district.
- **One new idea per stage**, and most of them are twists on verbs the player already knows. The four suit powers come one per chapter, in the Workshop's order: shield in chapter 3, tractor in 4, rockets in 5 and dash in 6.
- **The map grows to about 1.9 × 1.2 km.** The hard wall becomes a **soft edge**: over the sea or haze, the hero slows and drifts back. Any trip that takes more than 40 s at 15 m/s gets an **MRT hop**: land on a station pad and ride to any station you have visited. Each chapter starts at its own station, so the story never asks for a long flight.
- **The save becomes `skyline-run-v2`**, which reads and migrates v1. It adds chapter progress, unlocks each chapter when the previous chapter's boss is beaten, and pays 3 stars for each new stage and 5 for each chapter.

---

## 1. The map

The frame is the game's own: metres, x east, z south (north is -z), y up, with Marina Bay the ellipse round the origin. Geography is real but squeezed, as in `docs/skyline-districts.md`. Heights are at about 1:3 of the real thing (the CBD towers are 54 to 104 m), and a few small icons, such as the Universal Studios globe, are drawn larger so they read from the chase camera.

### Where the new districts sit

| District | `DistrictId` | Bounds x | Bounds z | Real direction from Marina Bay | What is there |
| --- | --- | --- | --- | --- | --- |
| Sentosa | `sentosa` | -560..-120 | 186..540 | South-west, across the water | HarbourFront and Mount Faber on the mainland shore, the cable car over the channel, the island with Resorts World, the Universal Studios globe, Imbiah and Siloso Beach |
| Orchard Road | `orchard` | -720..-351 | -470..-186 | North-west, past Fort Canning | Fort Canning's green hill, the Istana by Dhoby Ghaut, then the shopping belt west to ION Orchard, with the Christmas light-up over the road and Newton Food Centre to the north |
| Little India & Kampong Glam | `rochor` | -350..54 | -600..-186 | North | Raffles Hotel and Bugis just north of the Esplanade, Kampong Glam (Sultan Mosque, Haji Lane, Arab Street), then Little India to the north-west (Tekka Centre, Serangoon Road, the Tan Teng Niah house) |
| East Coast Park | `eastcoast` | 293..920 | -40..300 | East along the south coast | Marine Parade's HDB blocks, the long park strip with casuarinas and palms, the beach, Bedok Jetty, East Coast Lagoon Food Village, and container ships at anchor in the Strait |
| Jewel Changi | `changi` | 921..1180 | -260..300 | Far east | Jewel (the glass doughnut with the Rain Vortex inside), Terminal 1, the control tower and a runway along the east shore |

`rochor` is the real planning area that covers both Little India and Kampong Glam, so one id serves the pair. Its banner reads "Little India & Kampong Glam". East Coast Park and Jewel are two districts, so the "Now flying over" banner and the culling can tell them apart, but they share chapter 9.

A scratch check (outside the repo) confirmed that no new bounds overlap the five existing districts. `rochor`'s z1 stops at -186 because the river's z0 is -185, and `orchard`'s x1 stops at -351 because the river's x0 is -350. The gap between the Esplanade and Bugis (x -60..54, z -186..-112) is part of `rochor`'s data (Raffles Hotel, Bugis Junction and National Library fillers) but outside its bounds, so `districtAt` still calls it Marina Bay there, as it does today.

**Append order.** `DISTRICTS` becomes `[bay, river, chinatown, kallang, gardens, sentosa, orchard, rochor, eastcoast, changi]`. Every list built from it keeps the old entries first: `SOLIDS` (whose order `solidsNear` relies on), `ROOF_PADS`, the call sites, `TOKENS` (so a `skyline-free-v3` save's token indices still mean the same tokens), `COURSES` and `STALLS`. The new tokens take indices 70–79 (Sentosa), 80–89 (Orchard), 90–99 (`rochor`), 100–109 (East Coast) and 110–119 (Changi).

### World bounds and the soft edge

`WORLD` becomes x **-720..1180**, z **-600..540**: the bounding box of everything. It is no longer a wall. What is flyable is a union of rectangles, `FLY`, in a new `lib/skyline-world.ts`:

| `FLY` rectangle | x | z | Covers |
| --- | --- | --- | --- |
| City, west and middle | -720..54 | -600..190 | Orchard, `rochor`, the river, Chinatown, the bay's west half |
| City, east | 55..320 | -320..190 | The bay's east half, Kallang, Gardens |
| Sentosa | -560..-120 | 186..540 | HarbourFront, the channel and the island |
| East Coast | 293..920 | -40..300 | The park strip and the near Strait |
| Changi | 921..1180 | -260..300 | Jewel, the terminal, the runway |

The old `WORLD` (x -350..320, z -320..190) lies wholly inside the union (the scratch check found no point of it outside), so inside the old world the soft edge does nothing. Outside the union is either **sea** (south of the coast and east of the runway) or **haze**: the north and west edges, and the heartland block north of East Coast Park (x 320..920, z -600..-40), where Geylang and Bedok's blocks stand as far silhouettes.

**The soft edge** (`EDGE` in `lib/skyline-world.ts`, applied in `SkylineGame.moveHero` before the hero's move is integrated):

- `edgeOf(x, z)` returns `d`, the distance outside the union (0 inside), and `n`, the unit vector back towards the nearest point inside.
- **Warn (inside, within 40 m of the edge):** the goal line shows "Open sea ahead: turn back" or "Haze ahead: turn back", whichever `edgeKind` names. The scene thickens the fog towards that edge.
- **Slow (outside):** the outward part of the hero's key velocity is scaled by `max(0, 1 - d / 30)`, so a hero holding W slows smoothly to a stop about 30 m past the line. Sideways and inward movement are untouched. This is not a wall and adds no momentum: let go and the hero hovers as always.
- **Drift back (outside):** with no key pushing out, the hero is moved inward at `4 * min(1, (d + 4) / 10)` m/s (`EDGE.drift`, `EDGE.ramp`, `EDGE.slack`). A hero who lets go floats back inside within about 10 s. Like the Supertree landing glide, this is a nudge on position, not inertia. *As built (P0, 05-12-2026):* the `+ 4` slack was added because `d / 10` alone slows towards zero at the line and never quite gets there. A hero already flying back in gets no drift on top, so the keys alone bring them in, at full speed and never faster.
- **Backstop:** at 45 m outside, the position is clamped. It is never reached by flying, only by a dash pointed straight out.
- **Turning stays the player's.** Nothing turns the hero.
- The story bots never leave the bay, so the fingerprint is unaffected. `tests/skyline-world.mjs` checks three things: holding W at the edge stops within 30 to 32 m, letting go comes back inside, and nothing changes inside the old `WORLD`.
- *As built (P0):* the union is **`CORE` (the old box, x -350..320, z -320..190) plus whatever is ready**. That means each ready new district's bounds, plus each `FLY` rectangle once every district it `needs` is ready (`regionFor`, `REGION`). With nothing new ready, the edge sits exactly where the old hard clamp did. `FULL` is the finished map, for tests. `WORLD` is the finished map's bounding box, which only the parse check on Free Flight's saved spot uses. `ChapterGame` adds its own district even when it is not ready.

`edgeKind(x, z)` is `'sea'` where the point just outside is water in `LAND` (below) and `'haze'` otherwise.

**Land and sea.** The scene's ground is one `WORLD` rectangle today. It becomes `LAND` in `lib/skyline-world.ts`, a list of polygons: the mainland, with its south coast running from (-720, 190) along HarbourFront (z ≈ 200), Marina South (z ≈ 160), Gardens (z ≈ 140) and East Coast's beach (z ≈ 120) to Changi (x 1160); Sentosa (x -545..-150, z 300..525); and two islets for the look. `isWater(x, z)` is "not in `LAND`, or in a district's water". The engine's open-sea checks (where a falling tourist splashes, where drones may fly low) use it.

### Getting about: travel times and the MRT hop

Flight is 15 m/s, boosting 30 (Dora, 2x) or 25.5 (Enzo, 1.7x). **The 40 s cap is measured at the plain 15 m/s**, because a first-timer may not hold Shift. These are straight-line times from Free Flight's start, the Merlion pad (-85, 24), worked out by the scratch script:

| To | Distance | 15 m/s | Enzo 25.5 | Dora 30 |
| --- | ---: | ---: | ---: | ---: |
| Bayfront station | 183 m | 12 s | 7 s | 6 s |
| Clarke Quay station | 203 m | 14 s | 8 s | 7 s |
| Chinatown station | 128 m | 9 s | 5 s | 4 s |
| Gardens by the Bay station | 298 m | 20 s | 12 s | 10 s |
| Stadium station | 355 m | 24 s | 14 s | 12 s |
| HarbourFront station (Sentosa) | 346 m | 23 s | 14 s | 12 s |
| Siloso Beach | 628 m | 42 s | 25 s | 21 s |
| Bugis station | 333 m | 22 s | 13 s | 11 s |
| Tekka Centre | 505 m | 34 s | 20 s | 17 s |
| Orchard station | 575 m | 38 s | 23 s | 19 s |
| ION Orchard | 672 m | 45 s | 26 s | 22 s |
| Marine Parade station | 685 m | 46 s | 27 s | 23 s |
| Bedok Jetty's end | 812 m | 54 s | 32 s | 27 s |
| Changi Airport station | 1065 m | 71 s | 42 s | 36 s |
| Jewel | 1135 m | 76 s | 45 s | 38 s |

Hops between neighbouring districts all stay under 40 s at 15 m/s:

| Hop | Distance | 15 m/s |
| --- | ---: | ---: |
| Bayfront to Gardens | 115 m | 8 s |
| Clarke Quay to Chinatown | 156 m | 10 s |
| Chinatown to HarbourFront | 234 m | 16 s |
| Bugis to Stadium | 246 m | 16 s |
| Stadium to Gardens | 292 m | 19 s |
| Clarke Quay to Orchard | 375 m | 25 s |
| Marine Parade to Changi Airport | 381 m | 25 s |
| Gardens to Marine Parade | 410 m | 27 s |
| Stadium to Marine Parade | 443 m | 30 s |

Trips across the map do not stay under 40 s: Bayfront to Changi takes 60 s, HarbourFront to Changi 91 s and Orchard to Changi 105 s. So **yes, long hops need fast travel**.

**The MRT hop** (`lib/skyline-mrt.ts`). There is one fast-travel system, not two: the cable car is a set piece, not transport.

- **Stations.** Each district has one station pad: an MRT entrance canopy with the real station's name, 4 m tall, r 5.

  | Station | District | Spot (x, y, z) |
  | --- | --- | --- |
  | Bayfront | Marina Bay | (88, 4, 84) |
  | Clarke Quay | Singapore River | (-236, 4, -112) |
  | Chinatown | Chinatown | (-212, 4, 42) |
  | Gardens by the Bay | Gardens | (200, 4, 112) |
  | Stadium | Kallang | (205, 4, -180) |
  | HarbourFront | Sentosa | (-380, 4, 205) |
  | Orchard | Orchard Road | (-560, 4, -300) |
  | Bugis | Little India & Kampong Glam | (-10, 4, -300) |
  | Marine Parade | East Coast | (600, 4, 20) |
  | Changi Airport | Jewel Changi | (980, 4, 40) |

  These are targets. Each district packet's layout test may move its station up to 10 m to clear a solid or a tree.
- **Riding.** Landing on a station pad opens a small "Ride the MRT" card that lists every station visited so far (landed on, or flown over its district). Pick one with the arrow keys and Enter, or click it. A 3 s ride card follows (a painted carriage window with the line colour and a soft whoosh), and the hero arrives standing on the chosen station's pad, facing the district. Space or any move key on the card cancels it and takes off. The camera stays the chase camera throughout; nothing steers the hero.
- **Where it works.** In Free Flight it is always on. The story never needs it: each chapter starts at its own station, and "Continue" puts the hero there. Chapter 9 teaches it as a stage (9.2). A station counts as a rooftop for the log, like any other pad.

### Fog, far plane and culling for the bigger world

These are the facts in the scene today that the bigger world breaks, and the fix for each. All of them belong to packet **S** (scene).

| Today | Problem | Fix |
| --- | --- | --- |
| The sky cylinder (r 1000) and its cap sit at the origin | At Jewel (x 1050) the camera is outside the sky | Move both with the camera in x and z every frame (y unchanged) |
| One 1800 m sea sheet and a 1600 × 700 Strait sheet, both at the origin | No sea under Changi or south of Sentosa | One sheet that follows the camera, snapped to the 180 m UV period, so the world-space ripple never jumps. The seam-free shared water material stays |
| The ground is one `WORLD` rectangle | It would cover the Strait between HarbourFront and Sentosa | Build the ground from the `LAND` polygons (triangulated once at load), each with the grass tile |
| 64 far towers stand on `WORLD`'s north, west and east edges | The new districts now sit there | Rebuild the far ring along the haze edges only: the new north edge (z -640), the new west edge (x -760), and a band inside the East Coast haze block (z -140..-70, x 330..900) that reads as Marine Parade and Bedok. Same four facades and five shapes, still four draw calls |
| Fog runs 180 to 560 m (day) | Fine as it is | Keep each sky's fog. Near the soft edge, `fog.far` eases down to 220 m (warn band) so the haze or sea horizon reads as "nothing more this way" |
| The camera's far plane is 1400 m | Fine as it is | Keep it. Fog hides everything past 560 m, and the sky cylinder now stays within 1000 m |
| A district group is hidden beyond `CULL_AT` (450 m) from its bounds; Marina Bay is never culled | Big districts' bounds are long, so they would rarely cull | Keep 450 m and keep Marina Bay always on. Split any district longer than 320 m into **cells** (`District.cells: Bounds[]`), each its own group: `rochor` into Kampong Glam and Little India, Sentosa into HarbourFront plus the channel and the island, Orchard into Fort Canning plus the Istana and the belt, East Coast into three 210 m cells, Changi into Jewel and the airport |
| LODs switch at `LOD_AT` (180 m) | Fine as it is | Keep it. Every new model over 1,500 triangles ships a `-lod1` |

**Budget, held to 60 fps** (laptop GPU, muted Chromium, 1280×720, as for the night round):

- Each new district's group (or cell) after merging should come to **at most 140 draws** across all passes and **at most 70k triangles at LOD0**.
- The worst view must stay **at most 600 draws and 500k triangles**. The worst view is Marina Bay plus two neighbours, or East Coast's middle cell with Jewel at the fog's edge.
- Only landmarks and heroes cast shadows. Rows, trees, ships and props only receive them.
- Packet **I** measures fps, draws and triangles in every district by day and by night, and adds the rows to the table in `docs/skyline-night.md`.

### The new districts in detail

As in `skyline-districts.md`: each district file holds its bounds, gate, station, water, roads, landmarks with solids, rows, fillers, trees, movers, pads, collectibles and course. New to this round, it also holds its **Free Flight data** (call sites, hawker stalls, runaway loops, the course's name and par), which `lib/skyline-free.ts` concatenates after its own lists. Sizes are in metres: footprint × height. "Pad" means a landing pad with its y and r.

#### Sentosa (`lib/skyline-district-sentosa.ts`)

Bounds x -560..-120, z 186..540. Gate (HarbourFront station): (-380, 14, 196), facing south. Water: the channel (z 250..300) and the Strait round the island. Cells: HarbourFront plus the channel (z < 300), and the island.

| Landmark | Where (x, z) | Size | Solids | Model |
| --- | --- | --- | --- | --- |
| Mount Faber hill and Faber Peak station | (-470, 215) | Hill rx 40, ry 30, rz 30; station 14 × 10 × 4 on top | Dome, box | `sentosa.glb#faber` |
| VivoCity (wavy roof) | (-380, 213) | 80 × 26 × 14 | Box | `sentosa.glb#vivocity` |
| HarbourFront cable car tower | (-390, 240) | Lattice tower, 6 m base, 42 m tall | Cylinder r 3 | `sentosa.glb#cable-tower` |
| Mount Faber Line (cables and cabins) | Faber (-470, 34, 215) via the tower top (-390, 42, 240) to Imbiah (-330, 30, 400) | Two cables 4 m apart; 12 cabins (2.4 × 2.6 × 2.4) | Cables not solid; cabins are movers that bump without harm | `sentosa.glb#cable-cabin` (instanced) |
| Imbiah hill and Sentosa station | (-330, 400) | Hill ry 18; station 16 × 12 × 12 | Dome, box | `sentosa.glb#imbiah` |
| Sentosa Line (the island's cable car) | Imbiah (-330, 30, 400) to Siloso Point (-505, 14, 445) | Same cabins, 8 of them | As above | Shared cabin |
| Universal Studios globe | (-262, 335) | Globe r 5 on a 3 m fountain plinth r 8; the "UNIVERSAL" ring band turns | Cylinder r 8 to y 3; capsule (a sphere) r 5 at y 9 | `sentosa.glb#uss-globe` (the ring is its own node and turns) |
| Resorts World: Hard Rock Hotel Singapore | (-200, 370) | 40 × 20 × 20 | Box | `sentosa.glb#hardrock` |
| Resorts World: Crockfords Tower | (-170, 405) | Elliptical tower 18 × 12 × 24 | Cylinder r 9 | `sentosa.glb#crockfords` |
| Resorts World: the crystal canopy over the plaza | (-225, 380) | 30 × 16 glass roof at 8 m on thin columns | Box 7.5..8.5 | `sentosa.glb#rws-canopy` |
| Fort Siloso Skywalk | (-512, 380) | Lift tower 6 × 6 × 18 with a bridge 40 m to the fort | Box; capsule r 1.5 for the bridge | `sentosa.glb#skywalk` |
| Siloso Beach | x -540..-400, z 480..515 | Sand strip, beach huts (6 m), a lifeguard tower (3 × 3 × 6), a volleyball net | Lifeguard box | `sentosa.glb#lifeguard`, `#beach-hut` |

- **Movers:** cable cabins (new kind `cablecar`, 4 m/s, looping over both lines); a ferry from HarbourFront to the island (`bumboat`, reused); the Sentosa Express monorail on a 6 m viaduct from VivoCity to Resorts World (`mrt`, reused, 12 m/s, ping-pong).
- **Trees:** palms along Siloso Beach (about 30), raintrees over Imbiah and Mount Faber (about 20).
- **Pads:** HarbourFront station (-380, 4, 205) r 5; Faber Peak station roof (-470, 34, 215) r 5.5; Sentosa station roof at Imbiah (-330, 30, 400) r 5.5; Hard Rock Hotel roof (-200, 20, 370) r 5.5; Fort Siloso Skywalk top (-512, 18, 380) r 4.5; Siloso Beach lifeguard tower (-450, 6, 500) r 4.
- **Story-only pad:** the globe's plinth rim (-262, 3, 335), r 8, used in 6.4.
- **Course "Cable car glide",** par 26 s (to be retaken at 1.2 times the casual bot's help-off time, as for the others). Eight hoops from Faber Peak along the line to Imbiah, along the Sentosa Line to Siloso Point, then down onto the beach. Each hoop is at least 6 m from any solid and from the cables' sweep.
- **Tokens:** 10. Over the channel under the cables (2), on the globe's top (1), on the Hard Rock and Crockfords roofs (2), on Imbiah's hill (1), at the Skywalk's top (1), and along Siloso Beach (3).
- **Calls:**
  - *Cat:* on a moving cable cabin's roof (moves with the line, like the Flyer capsule), on the Crockfords ledge, on the Skywalk bridge.
  - *Kite:* in Siloso's palms (3 spots), on the Hard Rock roof edge, on the cable tower's crossbar.
  - *Fall:* from Faber Peak's lookout, the Skywalk top, the Hard Rock roof.
- **Hawker stall:** Malaysian Food Street, Resorts World (a stall row, x -240..-222, z 392..400, h 5, `build: true`).
- **Runaway loops:** (-300, 30, 270) over the channel and (-430, 30, 460) over the beach.

#### Orchard Road (`lib/skyline-district-orchard.ts`)

Bounds x -720..-351, z -470..-186. Gate (Orchard station): (-560, 14, -290), facing west down the road. Road: Orchard Road, 14 m wide, from (-370, -300) to (-710, -318), with a gentle kink at Somerset. Cells: Fort Canning, the Istana and Dhoby Ghaut (x > -500); and the belt (x ≤ -500).

| Landmark | Where (x, z) | Size | Solids | Model |
| --- | --- | --- | --- | --- |
| Fort Canning hill | (-385, -225) | Hill rx 35, ry 16, rz 30, with the Fort Gate | Dome | `orchard.glb#fort-canning` |
| The Istana (main building) | (-425, -405) | 34 × 20 × 14, a central tower 8 × 8 × 22, on a long lawn | Box, box | `orchard.glb#istana` (generated, see the art list) |
| Istana gate on Orchard Road | (-395, -318) | 16 × 3 × 7 | Box | `orchard.glb#istana-gate` |
| Plaza Singapura | (-430, -275) | 50 × 30 × 18 | Box | `orchard.glb#plaza-sing` |
| Mandarin Orchard | (-475, -345) | 22 × 22 × 50, with a crown | Box | `orchard.glb#mandarin` |
| Tangs and the Marriott (pagoda roofs) | (-610, -345) | Podium 28 × 22 × 12; tower 18 × 18 × 34; green-tiled pagoda roofs to 40 | Box, box, cylinder r 6 to 40 | `orchard.glb#tangs` (generated) |
| Ngee Ann City (Takashimaya), twin towers | (-560, -270) | Podium 60 × 30 × 14; two towers 16 × 16 × 40 | Three boxes | `orchard.glb#ngee-ann` |
| The Christmas tree in Ngee Ann City's civic plaza | (-560, -293) | Cone r 6, 18 m tall, with ornaments and a star | Cylinder r 1 trunk; cone as three stacked cylinders r 6, 4, 2 | `orchard.glb#xmas-tree` |
| Wisma Atria (blue glass) | (-605, -270) | 30 × 24 × 12 | Box | `orchard.glb#wisma` |
| Paragon | (-515, -268) | 30 × 24 × 24 | Box | `orchard.glb#paragon` |
| ION Orchard | (-655, -345) | Podium 56 × 34 × 14 with the curved glass and LED front; tower r 9, 70 m tall | Box, cylinder | `orchard.glb#ion` |
| Newton Food Centre | (-430, -452) | 40 × 22 × 6 | Box | `orchard.glb#newton` |
| Christmas light-up arches | Eight across the road every 40 m, from x -420 to -700 | Arch 18 m wide, 14 m tall, glowing garlands | Two capsules r 0.8 per arch (the legs); the span is not solid | `orchard.glb#light-arch` (instanced; the bulbs are a `c-light` emissive) |

- **Movers:** buses and taxis on Orchard Road (`bus`, `taxi`, reused); cars both ways.
- **Trees:** raintrees lining both pavements (about 40, the road's signature), lawn trees in the Istana (about 15), Fort Canning (about 12).
- **Pads:** Orchard station (-560, 4, -300) r 5; ION Orchard podium roof (-640, 14, -345) r 6; a Ngee Ann City tower (-575, 40, -270) r 5; Mandarin Orchard roof (-475, 50, -345) r 5; Wisma Atria roof (-605, 12, -270) r 5; Plaza Singapura roof (-430, 18, -275) r 5.5; Newton Food Centre roof (-430, 6, -452) r 5.
- **Story-only pad:** the Istana lawn (-425, 0.3, -380), r 6, a ground pad for 7.3.
- **Course "Christmas light-up run",** par 24 s: the eight arches in order, east to west, at 8 m.
- **Tokens:** 10. ION's tower top (1), one under each of four arches (4), the tree's star (1), the Istana's tower (1), Fort Canning's gate (1), the Mandarin crown (1), Newton's roof (1).
- **Calls:**
  - *Cat:* on ION's LED front ledge, on the Christmas tree's star, on the Mandarin crown.
  - *Kite:* in the Istana's lawn trees (2 spots), on Fort Canning's raintrees.
  - *Fall:* from the ION tower, a Ngee Ann tower, the Mandarin Orchard roof.
- **Hawker stall:** Newton Food Centre (the landmark itself, `build: false`).
- **Runaway loops:** (-560, 40, -320) over the road and (-420, 30, -230) over Fort Canning.

#### Little India & Kampong Glam (`lib/skyline-district-rochor.ts`)

Bounds x -350..54, z -600..-186. Gate (Bugis station): (-10, 14, -290), facing north. Roads: Victoria Street (x -30, z -190..-460), Arab Street (z -400), Serangoon Road (a diagonal from (-140, -360) to (-260, -580)). Cells: Kampong Glam and Bugis (x > -110); and Little India (x ≤ -110). The Esplanade-to-Bugis gap (x -60..54, z -186..-112) carries this file's fillers. It lies outside every district's bounds, so `districtAt` names it Marina Bay, as it does today.

| Landmark | Where (x, z) | Size | Solids | Model |
| --- | --- | --- | --- | --- |
| Raffles Hotel (filler band) | (-30, -150) | 40 × 22 × 14, white verandas | Box | `rochor.glb#raffles` |
| Bugis Junction and the National Library (fillers) | (10, -230), (-40, -250) | 50 × 30 × 16; 30 × 20 × 50 | Boxes | `rochor.glb#bugis-junction`, `props.glb#tower-c` |
| Sultan Mosque | (-10, -420) | Prayer hall 30 × 24 × 12; gold onion dome r 7 on a drum to 26 at the top of the finial; corner minarets r 1.5 to 22 | Box; capsule r 7 at y 17; four cylinders | `rochor.glb#sultan-mosque` (generated) |
| Bussorah Street palm mall | x -10, z -380..-350 | Palms, low lamps | None | Trees |
| Haji Lane mural shophouses | Two rows of 10 units facing an 8 m lane, x -40..20, z -372 and -386 | Units 6 × 12 × 12 | Row solids | Rows with the new `mural-a … mural-f` looks |
| Arab Street rows | Two rows of 8, x -60..-12, z -400 / -414 | 6 × 12 × 12 | Row solids | Existing `shophouse-a … d` |
| Tekka Centre | (-190, -470) | L-shape 60 × 40 × 10, terracotta and green | Two boxes | `rochor.glb#tekka` |
| Indian Heritage Centre | (-210, -420) | 20 × 20 × 18, a glass box with a stepwell lattice | Box | `rochor.glb#ihc` |
| House of Tan Teng Niah | (-150, -520) | 16 × 12 × 9, the rainbow villa | Box | `rochor.glb#tan-teng-niah` |
| Little India Arcade and Serangoon Road rows | Four rows along Serangoon Road | 6 × 12 × 10 | Row solids | Existing shophouses, plus `mural-c` and `mural-d` for colour |
| HDB blocks (Rochor and Kampong Glam) | (-300, -500), (40, -540) | 10 × 30 × 36 | Box | `props.glb#hdb` |
| Kampong Glam Park | (30, -440) | Open lawn 50 × 40 by the Malay Heritage Centre (filler 24 × 16 × 8) | Box (the heritage centre) | `rochor.glb#heritage` |

- **Seasonal:** the Deepavali light arches over Serangoon Road (6 arches, like Orchard's, in Little India's colours) are light cards only, with no solid and no course.
- **Movers:** buses on Victoria Street, taxis on Serangoon Road, and the Downtown Line train in and out of a portal near Bugis (`mrt`, reused, short run).
- **Pads:** Bugis station (-10, 4, -300) r 5; Raffles Hotel roof (-30, 14, -150) r 5.5; Tekka Centre roof (-190, 10, -470) r 5.5; Tan Teng Niah roof (-150, 9, -520) r 4.5; a Haji Lane rooftop (0, 12, -366) r 4.5; Indian Heritage Centre roof (-210, 18, -420) r 5; a Kampong Glam HDB rooftop (40, 36, -540) r 4.5.
- **Course "Kampong Glam lanes",** par 22 s: down Haji Lane under the bunting height (7 m), round the mosque well clear (40 m out, at 30 m), up Arab Street, then to Tekka.
- **Tokens:** 10. In Haji Lane (2, low), above the mosque's dome (1), Bussorah Street (1), Tekka's roof (1), Tan Teng Niah's roof (1), the heritage centre lawn (1), the HDB roofs (2), the Raffles Hotel veranda (1).
- **Calls:**
  - *Cat:* on a Haji Lane awning, on Tekka's roof edge, on the Tan Teng Niah balcony.
  - *Kite:* on Kampong Glam Park's trees (2), on an Arab Street roof, on the Serangoon Road arches.
  - *Fall:* from the HDB blocks (2), from the National Library tower.
- **Hawker stall:** Tekka Centre (the landmark, `build: false`).
- **Runaway loops:** (-100, 30, -320) and (-220, 30, -540).

The mosque is a landmark and a backdrop only. No fight, drone or spray touches it, and the course keeps 40 m clear of it (see 8.4 for where the boss stage is).

#### East Coast Park (`lib/skyline-district-eastcoast.ts`)

Bounds x 293..920, z -40..300. Gate (Marine Parade station): (600, 14, 10), facing south to the sea. Land runs north of z 120, with the beach at z 112..124 and the sea south of it. Cells: three, at x 293..503, 503..713 and 713..920.

| Landmark | Where (x, z) | Size | Solids | Model |
| --- | --- | --- | --- | --- |
| Marine Parade HDB slab blocks | Six along z -20..10, x 340..880 | 40 × 12 × 36 | Boxes | `props.glb#hdb` (reused) plus `eastcoast.glb#hdb-slab` |
| East Coast Park strip | z 40..112, the whole length | Lawn, cycling path, casuarinas and palms, BBQ pits, shelters 6 × 6 × 4 | Shelter boxes | `eastcoast.glb#shelter`, trees |
| Bedok Jetty | From the shore (700, 118) to (700, 225) | Deck 6 m wide at 3 m on piles, with lamp posts | Box 2.2..3, lamp cylinders | `eastcoast.glb#jetty` |
| East Coast Lagoon Food Village | (860, 92) | 40 × 22 × 6, a pavilion roof | Box | `eastcoast.glb#lagoon` |
| Container ships at anchor | (450, 250), (640, 270), (820, 245) | Hull 70 × 12 × 8, container stacks to 13, bridge 10 × 12 × 18 | Three boxes each | `eastcoast.glb#ship` (instanced, three colourways) |
| Marine Cove playground | (520, 80) | A tall play tower 8 × 8 × 12 | Box | `eastcoast.glb#playtower` |

- **Movers:** cyclists on the park path (new kind `bike`, 6 m/s, small and not solid), a tug and a ferry out at sea (`bumboat` reused, scaled), and cars on East Coast Parkway along z 30.
- **Trees:** casuarinas and palms along the strip (about 60, the strip's look).
- **Pads:** Marine Parade station (600, 4, 20) r 5; Bedok Jetty's end (700, 3, 222) r 5; East Coast Lagoon roof (860, 6, 92) r 5; Marine Cove play tower (520, 12, 80) r 4; container ship bridges (450, 18, 250) and (820, 18, 245), r 5 each; a Marine Parade HDB rooftop (560, 36, -5) r 4.5.
- **Course "Coast cruise",** par 26 s: six hoops along the beach from x 330 to 650 at 8 to 12 m, ending at Bedok Jetty.
- **Tokens:** 10. Along the strip (4), under the jetty's deck (1), on two ships' stacks (2), the play tower (1), the lagoon roof (1), an HDB roof (1).
- **Calls:**
  - *Cat:* on a shelter roof, the play tower, a ship's mast.
  - *Kite:* the strip is kite country, with five spots in the casuarinas along the beach.
  - *Fall:* from the HDB blocks (2) and a ship's bridge.
- **Hawker stall:** East Coast Lagoon Food Village (the landmark).
- **Runaway loops:** (400, 30, 160), (600, 30, 170), (800, 30, 160) and one per 200 m. The calls sweep in `tests/skyline.mjs` must find a site or a loop within 80 m everywhere in `FLY`, the sea included.

#### Jewel Changi (`lib/skyline-district-changi.ts`)

Bounds x 921..1180, z -260..300. Gate (Changi Airport station): (980, 14, 40), facing east at Jewel. Cells: Jewel (z > -60) and the airport (z ≤ -60).

| Landmark | Where (x, z) | Size | Solids | Model |
| --- | --- | --- | --- | --- |
| Jewel (the glass doughnut) | (1050, 20) | Shell rx 55, rz 45, ry 36, 1.2 m thick; oculus r 9 at the top; one ground door on the west, 16 m wide and 10 m tall | **New shape `shell`** (below) | `changi.glb#jewel` (glass outer, steel grid; LOD1) |
| The Rain Vortex | (1050, 20) | A falling water column r 4 from the oculus (y 36) to a pool r 10 | Not solid; flying into it is a `splash` (spray and sound, no harm) | `changi.glb#vortex` (a scrolling water shader on a cylinder) plus spray cards |
| Forest Valley and Canopy Park (inside) | A ring of terraced garden round the pool, r 18..40; a Canopy Park deck at y 18 on the east side | Terraces up to 10; deck 20 × 14 | Boxes (the terraces as four rising rings), deck box | `changi.glb#forest-valley`, `#canopy-park` |
| Terminal 1 | (1010, -120) | 120 × 40 × 16 | Box | `changi.glb#terminal` |
| Changi control tower | (1120, -140) | Shaft r 3 to 38, cab r 7 from 38 to 45 | Cylinder, cylinder | `changi.glb#tower` |
| The runway | x 1140..1175, z -250..290 | Flat, with markings | None | Ground decal |
| Parked jets | Four at T1's gates | 36 × 36 × 12 (wings), Singapore Airlines livery | Capsule (fuselage) r 2.6 | `changi.glb#jet` (instanced) |
| Skytrain link | T1 to Jewel at 8 m | A slim tube 4 m across | Capsule r 2 | `changi.glb#skytrain` |

**The `shell` shape** (packet 0 adds it to `Shape` and `DShape`, `pushOut` and `extent`):

```ts
{ k: 'shell'; x: number; z: number; rx: number; ry: number; rz: number; t: number; hole: number; door?: { yaw: number; w: number; h: number } }
```

- The ball is pushed out of the shell's thickness, from inside or outside alike.
- No push applies within `hole` of the top's middle, or inside the door's opening (within `w / 2` of the door's line and below `h`).
- So a hero can drop through the oculus into Forest Valley and fly out through the west door.
- No existing solid uses it, so the story hashes are untouched.

- **Movers:** a jet taxiing and taking off every 90 s (new kind `plane`: it rolls along the runway, then climbs out east past the edge and fades in the haze); the Skytrain shuttle (`mrt`, reused).
- **Pads:** Changi Airport station (980, 4, 40) r 5; Canopy Park, inside Jewel (1085, 18, 20) r 5; the control tower cab roof (1120, 45, -140) r 4.5; the Terminal 1 roof (1010, 16, -120) r 6.
- **Course "Vortex dive",** par 20 s: in at the oculus, two turns down round the Vortex (4 m clear of the water), out of the west door, and up round the control tower.
- **Tokens:** 10. The oculus rim (1), three spiralling round the Vortex inside (3), Canopy Park (1), the terminal roof (1), the tower cab (1), a jet's tail (1), the runway's end (1), the Skytrain (1).
- **Calls:**
  - *Cat:* on Canopy Park's net, on the control tower's railing, on the Skytrain.
  - *Kite:* in Forest Valley's top terrace trees (inside, 2 spots).
  - *Fall:* from the tower cab, the terminal roof, Jewel's oculus rim.
- **Hawker stall:** none. Jewel's food hall is inside and too tight for a chase.
- **Runaway loops:** (1000, 40, 180) and (1100, 40, -40).

---

## 2. The story

### The villain: Kaki

**Kaki** is SwarmCo's delivery assistant (the satay snatchers and the crane-mech are its riders). A *makan kaki* is the friend you eat with, and Kaki thinks of itself as everyone's friend. It is a round, cheerful rider drone with a screen for a face (two blinking eyes and a smile) and an insulated food bag for a body. It speaks only in delivery-app notifications, which pop up as toasts in the HUD:

> "Order picked up! 1 × Merlion spout. Rider: me 😊"
> "Your delivery is running late. Sorry lah!"
> "Order failed. Rerouting to: Singapore River."

**What SwarmCo wants:** an order came in for "the best of Singapore, deliver to SwarmCo HQ", and Kaki took it literally. In each chapter it tries to deliver one district's best-loved thing: the bumboats, Pagoda Street's lanterns, the Supertree lights, the National Stadium's match ball, the Universal Studios globe, the Christmas light-up, Haji Lane's walls (it wants to paint SwarmCo ads on them), and the Rain Vortex, bottled.

- **Kid-friendly:** nobody is hurt, and every stolen thing goes back ("Return to sender!" is the heroes' line).
- **Always gets away:** in each boss stage Kaki docks into a district-made rig. When the rig is beaten, Kaki pops out, blinks, and zips off with "Rerouting to: …", which names the next chapter.
- **Ongoing:** after the last chapter built, the end card reads "Order rescheduled. New ETA: soon lah!", and the chapter list shows a locked "Coming soon" card. It is never a finale.

Kaki is new art (see the art list). The rigs are SwarmCo machines in the crane-mech's family: orange panels, rivets, Kaki's screen in the cab.

### How chapters run

- **Engine.** `ChapterGame extends SkylineGame` lives in `lib/skyline-story.ts` (packet 0) and runs one chapter at a time from a `Chapter` record. Each chapter file supplies data plus rules through a small kit, so no chapter agent edits `skyline-game.ts` or `skyline-ai.ts`:

```ts
// lib/skyline-story-kit.ts (packet 0)
export interface StageSpec {
  id: string;                         // 'river-1'
  name: string; idea: string;         // the stage card's title and its one new idea, in a few words
  news: string; keys: string;         // the stage card's sentence and key line, as STAGES has today
  beacon: [number, number, number]; start: [number, number, number, number];
  timer?: { assist: number; strict: number };  // seconds; leave it out for an untimed stage
  lends?: VerbId;                     // a power lent from this stage on, story only (see "Suit powers")
  sky?: 'day' | 'golden' | 'dusk' | 'night';
}
export interface ChapterRules {
  begin(g: ChapterGame, n: number): void;                // set up stage n (spawn, meters, pads)
  tick(g: ChapterGame, n: number, ev: Ev[]): void;       // after the hero has moved and fired
  goal(g: ChapterGame, n: number): Goal;                 // the one thing to do next (the HUD's line and marker)
  landed?(g: ChapterGame, n: number, p: Pad, ev: Ev[]): void;
  pads?(g: ChapterGame, n: number): Pad[];               // extra or moving pads for this stage
  solids?(g: ChapterGame, n: number): Shape[];           // the boss rig, set-piece solids
  bot(g: ChapterGame, n: number, mind: Mind): Input;     // a human-delay bot that clears the stage
}
export interface Chapter {
  n: number; id: string; district: DistrictId; name: string; station: string;
  kaki: { open: string; done: string; next: string };    // the toasts at the start, after the boss, and "Rerouting to"
  stages: StageSpec[]; rules: ChapterRules; ready: boolean; // false until its district and art exist: shows "Coming soon"
}
```

- The kit gives the rules what they need: `g.spawnDrone`, `g.meter`, `g.clear`, `g.fail`, `g.pop` (a toast), `g.lend`, `g.mover` (pads that move with the hero aboard), `g.tow`, and the existing `drones`, `shots`, `worker`, `carrying` and `boss`.
- Moving pads carry a standing hero by the pad's own delta each tick.
- `SkylineGame` changes only by turning some `private` methods (`clear`, `moveHero`, `collide`, `fire`) to `protected` and by the soft edge. Both are checked by the fingerprint.
- **Rules that apply to every chapter:**
  - Every stage begins at a golden beacon, as today. Its card shows the stage name, the one new idea in a gold line ("New: …") and the keys.
  - A retry puts the hero back at the stage's start with full energy.
  - Energy is 7 cells with help on and 5 off (plus Armour), as today.
  - Stages are untimed unless the table says otherwise. Where there is a timer, it is at least 120 s with help on and 90 s off, shows its seconds left, and turns red in the last 10 s.
  - Nothing that runs out of time ends worse than "Try again".
- **Fair hints.** Every stage's goal has the marker or the edge arrow, the goal line in words, and the gold "New:" line on the card. A first-timer never needs anything the screen doesn't show. Each chapter's test plays its stages as a first-timer who sees only what is on screen (as `tests/skyline-catch.mjs` does for the crane catch): 12, 20 and 28 ticks late, aiming within the drawn cue. Help on must clear first try in at least 90 of 100 such runs, and help off in at least 70.
- **Stars.** 3 for each new stage the first time, and 5 for each chapter the first time its boss is beaten, the same as chapter 1 pays.

### Chapter order

| # | Chapter | District | Kaki's order | New power (lent in the story) | Boss rig |
| --- | --- | --- | --- | --- | --- |
| 1 | Marina Bay | `bay` | (today's story: satay, the crane worker, the crane-mech) | none | Crane-mech (unchanged) |
| 2 | Up the river | `river` | 12 bumboats | none | The Tug-locker |
| 3 | Lantern night | `chinatown` | Every lantern on Pagoda Street | Bubble shield (K) | The Pinnacle locker |
| 4 | Grove lights | `gardens` | The Supertree lights | Tractor beam (I) | The Cloud Forest kite-rig |
| 5 | Match day | `kallang` | The National Stadium's match ball | Rocket pods (U) | The roof-crawler |
| 6 | Island hop | `sentosa` | The Universal Studios globe, gift-wrapped | Sonic dash (X) | The globe-lifter |
| 7 | Light-up | `orchard` | The Christmas light-up, all of it | none | The ribbon-mech |
| 8 | Lane colours | `rochor` | Haji Lane's walls, in SwarmCo orange | none | The spray-mech |
| 9 | Wheels up | `eastcoast` + `changi` | The Rain Vortex, bottled | none | The vortex bottler |

Kaki's route: west up the river, south-west to Chinatown, east across the bay to the Gardens, north to Kallang, then the long way out to Sentosa, up to Orchard, across to Little India and Kampong Glam, and finally east along the coast to the airport.

### Every stage

The columns:

- **Story:** one sentence of story.
- **New idea:** the stage's one new thing.
- **Goal:** what clears the stage.
- **Help on / help off:** the numbers that change with help.
- **How a first-timer finds it:** the on-screen cue.

"Find" cues always include the marker. They are listed only where there is more.

#### Chapter 1: Marina Bay (unchanged)

Take off, Rooftops, Satay raid, Crane rescue, Crane-mech: exactly as in `docs/skyline.md`. The only addition is the toast after the crane-mech: "Order failed. Rerouting to: Singapore River." It shows on the win card, which is the page's concern, so the engine is untouched.

#### Chapter 2: Up the river (Singapore River)

Starts at Clarke Quay station. Kaki: "Order placed! 12 × bumboat. Pickup: Singapore River."

| # | Stage | Story | New idea | Goal | Help on / help off | How a first-timer finds it |
| --- | --- | --- | --- | --- | --- | --- |
| 2.1 | Bumboat escort | Kaki has tagged a bumboat for pickup, and it can't be grabbed while a Guardian flies beside it. | Stay near a moving thing | The tagged bumboat sails from Anderson Bridge to Clarke Quay (about 230 m). Stay inside its gold ring; outside it, the boat stops and honks, with no fail | Ring 25 m, boat 4 m/s; 15 m, 5 m/s | A gold ring on the water round the boat; the line says "Stay inside the gold ring"; a honk and a grey ring when you're out |
| 2.2 | Return to sender | Rider drones are carrying stolen coolers of satay up the river. | A blasted drone drops what it carries | Blast a carrier, then catch the cooler as it falls (the crane-catch column of light) and land on the Clarke Quay pad. 4 coolers | 4 coolers, falls 3 m/s, catch column r 9; 5 coolers, 4.5 m/s, r 6 | The cooler lights its column at once; the line switches "Blast the carrier" → "Catch the cooler" → "Land on Clarke Quay" |
| 2.3 | Rider rush | Kaki's riders start diving at the Guardians themselves. | Attackers that come from off screen | Down 8 riders round the Clarke Quay canopies. A rider glows red, then dashes at where you were | 8 riders, red glow 1.2 s, 2 at once; 10, 0.8 s, 3 at once | Red edge pips (`dronePips`) for riders off screen, plus a rising whine; the line says "Riders behind you: turn to face the red pips" |
| 2.4 | **Boss: the Tug-locker** | Kaki docks into a river tug stacked with parcel lockers, towing three bumboats. | The weak spot is on its back | Blast the glowing locker hatch at its stern. The tug turns slowly to keep the hatch away, and fires water arcs (a red column, as the crane-mech's slam) | 12 hits, turns 0.3 rad/s, arc warning 2.5 s; 20 hits, 0.5 rad/s, 1.4 s | The hatch glows and the marker sits on it; the line says "Fly round behind the tug" while it faces you |

Chapter end: the bumboats bob home. Kaki: "Order failed. Rerouting to: Chinatown."

#### Chapter 3: Lantern night (Chinatown)

Starts at Chinatown station, at golden hour (the story's first non-day sky). Kaki: "Order placed! All lanterns, Pagoda Street."

| # | Stage | Story | New idea | Goal | Help on / help off | How a first-timer finds it |
| --- | --- | --- | --- | --- | --- | --- |
| 3.1 | Hang them back | The lanterns Kaki dropped need to go back on their hooks before dark. | Deliver mid-air, without landing | Fly into a lantern in the crate to pick it up, then touch it to a glowing hook along Pagoda Street. 5 lanterns | 5, hook reach 3 m; 6, 2 m | The next hook pulses gold; the carried lantern swings at the hero's side; the line says "Touch the lantern to the gold hook" |
| 3.2 | Firecracker foam | Kaki's riders lob foam "firecrackers", and Mdm Lim's stall needs cover. The Workshop lends the **Bubble shield**. | Hold K to block | Block 5 foam pellets as three riders take turns to glow red and lob one (the Umbrella drill, in the street) | 5 pellets, 9 m/s, glow 1.2 s, a hit is a harmless splat; 7, 12 m/s, 0.8 s, a hit costs 1 energy | The power panel appears with a pulsing K tile; the card says "New: hold K for a bubble shield"; the line says "Hold K as the red one throws" |
| 3.3 | Maxwell lunch guard | Riders are perching on Maxwell Food Centre's roof to scoop up chicken rice. | Defend a meter over time | Keep the Maxwell meter from filling for 90 s. A perched rider fills it; blasting it off stops it | 2 riders at a time, 40 s to fill per rider; 3 at a time, 28 s. Timer 90 s either way, counting up to survive | The meter is in the HUD panel (as the night show's barges); perched riders glow orange; the line says "Blast the riders off the roof" |
| 3.4 | **Boss: the Pinnacle locker** | Kaki docks into a giant parcel locker on the Pinnacle@Duxton's sky bridge. | Bounce its bolts back with the shield to open it | A locker door opens only when one of its own bolts is bounced back (hold K as it comes, as in the drone storm); then blast inside | 3 doors, a bolt every 4 s; 4 doors, every 3 s | The cannon above the next door glows red before it fires; the line says "Hold K as the bolt comes: it bounces back" |

Kaki: "Order failed. Rerouting to: Gardens by the Bay."

#### Chapter 4: Grove lights (Gardens by the Bay)

Starts at Gardens by the Bay station, at dusk, so the Supertree lights read. Kaki: "Order placed! Supertree lights × 18."

| # | Stage | Story | New idea | Goal | Help on / help off | How a first-timer finds it |
| --- | --- | --- | --- | --- | --- | --- |
| 4.1 | Switch the grove on | Kaki unplugged the grove; each Supertree has a switch on its crown. | Fly into a switch to turn something on | Touch 6 glowing switches on the crowns; each tree lights up as you go | Switch reach 4 m; 2.5 m | Each unlit switch glows teal; the lit tree is the reward; the line counts "Switches 2 of 6" |
| 4.2 | Reel them in | Sleepy riders are tangled in the canopy lights. The Workshop lends the **Tractor beam**. | Hold I to reel a drone in | Face a tangled rider and hold I until it is pulled in. 3 riders | 3 riders, cone 0.5 rad, range 40 m; 4, the same cone | The I tile pulses; the card says "New: hold I, facing it"; a dotted line shows which rider the beam would take |
| 4.3 | Orchid tow | Kaki dropped a crate of orchids too heavy to carry. | Tow a heavy thing | Tow the crate on the beam from the grove to the Flower Dome pad. The crate follows at 0.6 times your speed; let go of I and it settles where it is, with no loss | Pad reach 6 m; 4 m | The crate and the pad glow gold, joined by a faint path; the line says "Hold I and fly to the Flower Dome" |
| 4.4 | **Boss: the Cloud Forest kite-rig** | Kaki floats a huge SwarmCo kite-drone, pinned to the Cloud Forest with four cables. | Pull its anchor pins with the tractor | Pull each pin (hold I on it for 1.5 s) while the rig sweeps a red band (as the crane-mech's boom). After the last pin it sags, and you blast its core | 4 pins, then 8 core hits; 6 pins, 14 hits | The pins glow gold where the cables meet the dome; the line says "Pull the gold pins: hold I" |

Kaki: "Order failed. Rerouting to: Kallang."

#### Chapter 5: Match day (Kallang)

Starts at Stadium station. Kaki: "Order placed! 1 × match ball, National Stadium."

| # | Stage | Story | New idea | Goal | Help on / help off | How a first-timer finds it |
| --- | --- | --- | --- | --- | --- | --- |
| 5.1 | Basin race | Kaki's fastest rider bets it can lap the Kallang Basin before a Guardian. | A rival in the race | Fly 8 hoops round the basin before the rider. Losing shows "So close! Again?" and is not a knock-out | Rider 12.5 m/s (the hero flies 15); 14 m/s | The rider has a name tag and a trail; a "You 2nd" place tag; the hoops are gold, the next one bright |
| 5.2 | Armoured haulers | Kaki's haulers carry the match ball's crate in riveted shells. The Workshop lends **Rocket pods**. | Tap U to crack armour | Blasts clang off; one tap of U locks up to four and cracks them, then blast. 4 haulers | 4 haulers; 6 | The U tile pulses; the card says "New: tap U to fire rockets"; lock brackets show on each hauler in range |
| 5.3 | Capsule hop | A Flyer engineer is stuck in a capsule going round. | Land on a moving pad | Land on the marked capsule's roof as it rises (the wheel turns, so the capsule moves about 1.4 m/s); the engineer climbs on; land at the terminal | Capsule pad r 5, reach as the usual landing funnel; r 4 | The capsule's roof wears the teal landing ring; the "C: hold to land" cue works on it as on any pad |
| 5.4 | **Boss: the roof-crawler** | Kaki's crawler clings under the Stadium's roof and keeps the ball inside. | Get in while the gap is open | The roof slides open for a while every 20 s; fly in through the gap and blast the crawler. When it shuts, fly out, or hover clear inside (the crawler sprays a red column there) | Open 8 s, 10 hits; open 5 s, 18 hits | The opening glows gold with a countdown ring; the line says "The roof is opening: fly in!" |

Kaki: "Order failed. Rerouting to: Sentosa." It flies off south over the city (seen on the end card).

#### Chapter 6: Island hop (Sentosa)

Starts at HarbourFront station. Kaki: "Order placed! 1 × globe, gift-wrapped. Pickup: Sentosa."

| # | Stage | Story | New idea | Goal | Help on / help off | How a first-timer finds it |
| --- | --- | --- | --- | --- | --- | --- |
| 6.1 | Cable car tow | Kaki has jammed the Mount Faber Line, and a cabin of tourists hangs over the channel. | Tow along a line | Hold I on the cabin and fly towards Sentosa station; it slides along the cable (at most 5 m/s) and stops when you let go | Pull reach 30 m; 20 m | The cabin and the station glow gold; arrows run along the cable; the line says "Hold I and fly to Sentosa station" |
| 6.2 | Globe guard | Riders are unbolting the globe in neat lines. The Workshop lends the **Sonic dash**. | Tap X to dash through a line | Dash through a line of riders to stun them all, then blast them. 3 lines | 3 riders a line; 4 | The X tile pulses; the card says "New: tap X to dash through them"; a gold arrow shows the line to dash along |
| 6.3 | Siloso breeze | Kids' kites have blown into the palms, and the sea breeze is gusty. | Wind pushes you | Free 4 kites from the palms (fly into them) and take them to the kids on the lifeguard tower pad. Gusts push the hero sideways while they blow (a push on position, never on the heading) | Gust 2 m/s, gusts 3 s on and 5 s off; 3.5 m/s, 4 s on and 4 s off | Flags on the beach and painted wind streaks show the gust and its side; the line says "Gust from the sea: lean into it" |
| 6.4 | **Boss: the globe-lifter** | Kaki lifts the whole globe under a four-rotor lifter and heads along the cable line for the sea. | A boss that travels | Pop its 4 rotor pods (rockets crack them, or blasts with help on) as it flies the line; when the last pops, the globe drops: catch it on the tractor and lower it onto its plinth pad. If it reaches the sea edge it turns back, so there is no fail but a knock-out | Pods 4, blasts work too, globe catch reach 10 m; pods 6, rockets needed, 6 m | The pods glow; the line says "Pop the rotor pods"; then "Catch the globe: hold I" with the plinth marked gold |

Kaki: "Order failed. Rerouting to: Orchard Road."

#### Chapter 7: Light-up (Orchard Road)

Starts at Orchard station at dusk, in the Christmas light-up. Kaki: "Order placed! Christmas light-up × all."

| # | Stage | Story | New idea | Goal | Help on / help off | How a first-timer finds it |
| --- | --- | --- | --- | --- | --- | --- |
| 7.1 | Arch by arch | Kaki has the arches on a timer, and they only stay lit while a Guardian keeps up. | A goal that is only open for a while | Fly the 8 light arches in order; each lights up for a few seconds and must be passed while lit. A missed arch relights after 3 s | Lit for 8 s; 5 s | The lit arch glows gold with a draining ring of bulbs; the next one is faint; the line says "Through the lit arch!" |
| 7.2 | Gift drop | Riders are tipping gift boxes off ION's roof. | Several things falling at once | Catch falling gifts and drop them into the basket ring at the Christmas tree's foot (as the lanterns in 3.1). 5 of 8 | One falling at a time, 2.5 m/s; two at a time, 3.5 m/s, 6 of 8 | Each falling gift has its column of light; the next to land is gold, the other silver |
| 7.3 | Istana hush | Riders are hiding in the Istana's garden party, where no one may blast. | A no-blast zone | Pull riders out past the green line with the tractor, then blast them outside. 5 riders. J does nothing inside (a soft "shh" and a pop) | 5; 7 | A green dashed boundary on the lawn; the line says "No blasting in the Istana: pull them out with I" |
| 7.4 | **Boss: the ribbon-mech** | Kaki wraps the giant Christmas tree from a ribbon-mech over Ngee Ann City's plaza. | Two weak spots at once | Hit both antenna bulbs within a short window (rockets lock both, or two quick blasts) to unwrap a layer; 3 layers. It sweeps ribbon bands (red band) | Window 3 s; 2 s | Both bulbs glow and a shared ring drains after the first hit; the line says "Hit the other bulb now!" |

Kaki: "Order failed. Rerouting to: Little India & Kampong Glam."

#### Chapter 8: Lane colours (Little India & Kampong Glam)

Starts at Bugis station. Kaki: "Order placed! Haji Lane walls, repaint in SwarmCo orange."

| # | Stage | Story | New idea | Goal | Help on / help off | How a first-timer finds it |
| --- | --- | --- | --- | --- | --- | --- |
| 8.1 | Bunting lane | Haji Lane's bunting is up for the weekend, and Kaki's spray cans are at the far end. | A low ceiling | Fly the length of Haji Lane under the bunting lines (at 9 m). Touching one bounces you back 3 m, with no harm | Bunting at 9 m, lane hoops r 4; 8 m, r 3 | The bunting flutters; when you rise near it, the line says "Stay under the bunting"; a gold end hoop |
| 8.2 | Peekaboo sprayers | Riders duck behind water tanks and chimneys to spray the murals. | Targets that hide | Blast each rider while it peeks out to spray. 6 riders | Peek 2.5 s; 1.5 s, 8 riders | A rider about to peek shakes its tank (a rattle sound and a little puff); the line says "Wait for it to peek out" |
| 8.3 | Tekka lunch rush | Riders raid Tekka Centre and the Tan Teng Niah house at once. | Two places to guard | Keep both meters from filling for 100 s; the riders go for one side at a time, and switch | 40 s to fill; 28 s | Two meters in the panel, the side under attack flashing; the marker points at the busy side |
| 8.4 | **Boss: the spray-mech** | Kaki's spray-mech hovers over Kampong Glam Park, beside the Malay Heritage Centre, well away from the mosque. | Swap heroes to match its colour | Its shield turns orange or lime; only Dora's blasts (orange) or Enzo's (lime) get through. Tab to the matching hero | Colour holds 8 s, 12 hits; 5 s, 20 hits | The shield's colour matches the hero's trim, and a "Tab: Enzo" chip lights; the line says "Lime shield: swap to Enzo (Tab)" |

Kaki: "Order failed. Rerouting to: Changi Airport. Wheels up!"

#### Chapter 9: Wheels up (East Coast & Jewel Changi)

Starts at Marine Parade station. Kaki: "Order placed! 1 × Rain Vortex, bottled. Then: wheels up."

| # | Stage | Story | New idea | Goal | Help on / help off | How a first-timer finds it |
| --- | --- | --- | --- | --- | --- | --- |
| 9.1 | Real deliveries | At East Coast Lagoon, Kaki's riders hide among the real food-delivery drones. | Tell friend from foe | Blast only the riders with red tags. 6 riders; a wrong hit makes the drone say "Sorry ah, wrong order!" | 6 riders, a wrong hit costs nothing; 8, a wrong hit costs 5 s on the 120 s timer | Red tags and SwarmCo orange; the real ones wear green bags; the line says "Only the red-tagged ones" |
| 9.2 | Next stop: Changi Airport | Kaki's cargo drone is heading for the airport, too far to chase on thrusters. | The MRT hop | Land on Marine Parade station's pad, ride the MRT to Changi Airport (the ride card), and step out | None | The station pad's teal ring; the ride card lists only Changi Airport, highlighted; the line says "Land on the MRT pad" |
| 9.3 | Into Jewel | Kaki is inside Jewel, at the Rain Vortex. | Fly inside a building | Drop through the oculus (or fly in the west door) and land on Canopy Park | Oculus marked by a gold ring r 9; the same | A gold ring over the oculus and a "Fly down through the hole" line; inside, the camera pull-in is already tuned for tight spaces |
| 9.4 | **Boss: the vortex bottler** | Kaki's bottler sits over the Rain Vortex's pool, sucking the water into a giant bottle. | A pull towards the boss | Shut its 4 valves (blast each), while the funnel's suction pulls the hero gently towards it (a push on position); fly against it. Then blast Kaki's cab | Pull 2 m/s, 4 valves, cab 8 hits; 3 m/s, 6 valves, 14 hits | Streaks flow into the funnel; the valves glow; the line says "Fly against the pull and blast the valves" |

The ending card is not a finale. The Rain Vortex pours again. Kaki pops out, blinks, and zooms onto a cargo jet on the runway: "Order rescheduled. New ETA: soon lah!" The chapter list then shows a locked card, "Chapter 10: coming soon".

### Boss stages, in one line each

| Ch | Boss | Its one new idea | Old dangers it reuses |
| --- | --- | --- | --- |
| 1 | Crane-mech | Phases, red warnings | (unchanged) |
| 2 | Tug-locker | Weak spot on its back | Red column |
| 3 | Pinnacle locker | Bounce its bolts with the shield | Bolt glow |
| 4 | Cloud Forest kite-rig | Pull pins with the tractor | Red band |
| 5 | Roof-crawler | A gap that opens and shuts | Red column |
| 6 | Globe-lifter | It travels a path | Rotor pods (rockets) |
| 7 | Ribbon-mech | Two weak spots at once | Red band |
| 8 | Spray-mech | Swap heroes to match colour | Red column |
| 9 | Vortex bottler | Suction pulls you | Valves, the cab |

Every boss gives a short safe pause at each phase change, as the crane-mech does. A bot that never dodges beats it with help on; with help off it is knocked out (the same rule as the crane-mech).

### Suit powers by chapter

The four powers keep the Workshop's fixed order: shield, tractor, rockets, dash.

| Chapter | Power taught | Where it is used again |
| --- | --- | --- |
| 3 | Bubble shield (3.2) | 3.4 |
| 4 | Tractor beam (4.2) | 4.3, 4.4, 6.1, 6.4, 7.3 |
| 5 | Rocket pods (5.2) | 5.4, 6.4, 7.4 (optional) |
| 6 | Sonic dash (6.2) | 6.2 only, then optional |
| 7 to 9 | No new power. Each stage's new idea is in the world (a timed arch, a no-blast zone, a colour swap, the MRT, flying inside, suction) | All four, optional |

- **Lent in the story (proposed):** from the stage that teaches it, the power is worn in the story even if it isn't bought (`StageSpec.lends`; `ChapterGame` wears the owned suit plus the lent verbs). A player who owns nothing still gets the base power bar (100). Free Flight is unchanged: powers are bought there with stars.
- **The training stage counts:** clearing 3.2, 4.2, 5.2 or 6.2 marks that verb as trained in `skyline-suit-v1` (`trained`), so buying it later skips the Free Flight drill.
- **Chapter 1 never lends anything,** so its hashes hold.

### Unlocking and the save

**`skyline-run-v2`** (`lib/skyline-story-save.ts`, packet 0):

```ts
interface SaveV2 {
  v: 2; assist: boolean; who: Who; muted: boolean;
  chapter: number; stage: number; run: Run | null;   // where Continue goes, and the run's totals so far
  open: number;                                     // the highest chapter unlocked (1..)
  best: Record<number, number>; clears: Record<number, number>;  // per chapter: best whole-chapter time (s), clears
}
```

- **Migration:** `parseSaveV2(v2Raw, v1Raw)` reads `skyline-run-v2`. With none, it reads `skyline-run-v1` with today's `parseSave` and makes `chapter: 1`, `stage: v1.stage`, `run: v1.run`, `best: { 1: v1.best }`, `clears: { 1: v1.clears }`, `open: v1.clears > 0 ? 2 : 1`. A broken v2 save starts fresh, and the v1 key is left in place, so rolling back loses nothing.
- **Chapter 1** still runs `SkylineGame` and records through today's `record`. The v2 wrapper copies the result in, so chapter 1's best time and clears mean exactly what they do today.
- **Unlocking:** chapter n+1 opens the first time chapter n's boss is beaten. A chapter whose `ready` is false shows "Coming soon" even when open, so chapters 2 to 5 can ship before 6 to 9.
- **Start card:** "Continue: Chapter 3, Stage 2" (Space), the chapter list (C opens it: number, name, district, stars earned, locked or open), N starts the current chapter over, F is Free Flight as now.
- **Best times:** only a run begun at a chapter's first stage sets that chapter's best, as now.
- **Stars:** the suit save's `story` field keeps stage keys as numbers. Chapter 1's stages are 0–4 as now, and chapter c's stage s is `c * 100 + s` (201, 202 …). `parseSuit` today drops anything 5 or over, so packet 0 widens its filter to also accept `c * 100 + s` for c 2–99 and s 0–9. A new `chapters: number[]` lists chapters cleared, for their +5. `storyStars` adds both. Old suit saves read as before, so no version bump is needed.

---

## 3. Art list

The house style is the existing one: stylised toon low-poly with clear silhouettes, Codex-painted tiles, meshopt GLBs, and `-lod1` at about a third of the triangles for anything over 1,500. Each district gets its own GLB and its own texture folder, `public/art/skyline/<district>/`, so packets can't overwrite each other's tiles. Every new facade tile also needs its **night pair** (`night/<tile>.webp` and the lit-window emissive) and its glow cards in `NightScene`, because Free Flight's Night sky swaps every facade.

The methods:

- **Blender:** hand-built in `art/blender/skyline_<district>.py`, like `skyline_city.py`.
- **Hunyuan:** a Codex picture turned into a mesh by the `tencent/Hunyuan3D-2.1` Space from the Mac, then cleaned, fitted, decimated and baked as the Merlion was (`docs/skyline-landmarks.md`, "The art"). This is used for ornate landmarks where a parametric build would read flat.

### Models

| District | Model (node) | Tris LOD0 (LOD1) | Placed | Method |
| --- | --- | --- | --- | --- |
| Sentosa | `faber` (hill and station) | 2,400 (800) | 1 | Blender |
| | `vivocity` | 1,200 | 1 | Blender |
| | `cable-tower` | 1,800 (600) | 1 | Blender |
| | `cable-cabin` | 300 | 20, instanced | Blender |
| | `imbiah` (hill and station) | 2,000 (700) | 1 | Blender |
| | `uss-globe` with turning `uss-ring` | 4,000 (1,300) | 1 | Blender; the lettering on a painted band |
| | `hardrock` | 900 | 1 | Blender |
| | `crockfords` | 1,100 | 1 | Blender |
| | `rws-canopy` | 600 | 1 | Blender (`glass-clear`) |
| | `skywalk` | 1,600 (550) | 1 | Blender |
| | `lifeguard`, `beach-hut` | 200, 150 | 1, 6 | Blender |
| Orchard | `fort-canning` | 1,500 | 1 | Blender |
| | `istana` | 12,000 (4,000) | 1 | **Hunyuan** |
| | `istana-gate`, `plaza-sing` | 400, 600 | 1 each | Blender |
| | `mandarin` | 900 | 1 | Blender |
| | `tangs` (Tangs and the Marriott, pagoda roofs) | 10,000 (3,300) | 1 | **Hunyuan** |
| | `ngee-ann` | 1,400 | 1 | Blender |
| | `xmas-tree` | 3,000 (1,000) | 1 | Blender (ornaments are `c-light` emissive) |
| | `wisma`, `paragon` | 500, 500 | 1 each | Blender |
| | `ion` (podium front and tower) | 4,500 (1,500) | 1 | Blender |
| | `newton` | 600 | 1 | Blender |
| | `light-arch` | 800 | 8, instanced | Blender |
| `rochor` | `sultan-mosque` | 15,000 (5,000) | 1 | **Hunyuan** |
| | `raffles`, `bugis-junction` | 1,800 (600), 700 | 1 each | Blender |
| | `tekka` | 1,200 | 1 | Blender |
| | `ihc` (Indian Heritage Centre) | 800 | 1 | Blender |
| | `tan-teng-niah` | 1,600 (550) | 1 | Blender (the rainbow facade is a painted tile) |
| | `heritage` (Malay Heritage Centre) | 900 | 1 | Blender |
| | Rows: Haji Lane mural shophouses | 90 each (row units) | 20 | Existing shophouse unit with six new `mural-*` looks |
| East Coast | `hdb-slab` | 300 | 6 | Blender (the `hdb` tile) |
| | `shelter` | 120 | 10, instanced | Blender |
| | `jetty` | 1,400 | 1 | Blender |
| | `lagoon` | 800 | 1 | Blender |
| | `ship` (three colourways by material) | 1,500 (500) | 3, instanced | Blender |
| | `playtower` | 500 | 1 | Blender |
| | `bike` (cyclist) | 250 | 8, instanced | Blender |
| Changi | `jewel` (glass shell, grid) | 9,000 (3,000) | 1 | Blender (parametric torus) |
| | `vortex` (column and pool) | 600 | 1 | Blender plus a water shader |
| | `forest-valley` (terraces and trees) | 6,000 (2,000) | 1 | Blender |
| | `canopy-park` | 500 | 1 | Blender |
| | `terminal`, `tower`, `skytrain` | 1,000, 1,400, 300 | 1 each | Blender |
| | `jet` | 1,800 (600) | 4, instanced, plus the taxiing one | Blender |
| Movers | `cablecar` (Sentosa's cabin, shared), `plane` (the `jet`), `bike` | (above) | | |
| Kaki and the rigs | `kaki` (rider drone with a screen face; clips: idle, wave, pop-out, zoom-off, sulk) | 3,000 | 1 | Blender, rigged like `skyline_swarm.py`; screen faces from a painted atlas |
| | `rig-tug`, `rig-locker`, `rig-kite`, `rig-crawler` | 2,500 to 4,000 each | 1 each | Blender, rigged (packet K1) |
| | `rig-lifter`, `rig-ribbon`, `rig-spray`, `rig-bottler` | 2,500 to 4,000 each | 1 each | Blender, rigged (packet K2) |
| Chapter props | Lantern, hook, cooler, orchid crate, gift box, basket ring, switch, anchor pin, kite (reuse), match-ball crate, foam pellet, tagged bumboat (a tag on the existing boat), delivery drone (green bag) | 100 to 600 each | Varies | Blender, one `props-story.glb` (packet K1) |

**Totals per district at LOD0, before instancing:**

| District | Triangles at LOD0 |
| --- | ---: |
| Sentosa | about 25k |
| Orchard | about 45k (the two generated ones are 22k of it) |
| `rochor` | about 30k |
| East Coast | about 15k, plus trees |
| Changi | about 30k |

Every district stays inside its 70k budget.

### Tiles (Codex, 512 unless noted, each with a night pair)

| District | Tiles |
| --- | --- |
| Sentosa | `vivocity`, `hardrock`, `crockfords`, `sand`, `beach-hut`, `cabin-red`, `uss-band` (1024 × 128, the globe's lettered ring) |
| Orchard | `ion-led` (1024), `ngee-ann`, `wisma-blue`, `paragon`, `mandarin`, `plaza-sing`, `istana-wall` (if the generated mesh needs a tile), `xmas-bulbs` (emissive) |
| `rochor` | `mural-a` … `mural-f` (six Haji Lane murals, each a whole frontage like `shophouse-a`), `tekka`, `ihc-lattice`, `tan-teng-niah` (the rainbow facade), `raffles`, `heritage` |
| East Coast | `hdb-slab`, `casuarina` (alpha sprite), `ship-hull`, `containers`, `jetty-deck` |
| Changi | `jewel-glass` (1024), `vortex-water` (scrolling), `terminal`, `tower`, `jet-sia` (the livery), `runway` |
| Kaki | `kaki-faces` (an atlas of 8 expressions), `swarm-panel` (shared by the rigs) |
| UI | `mrt-card` (the carriage window, 1536 × 1024), the MRT line-colour chips, `kaki-toast` (the notification icon), and a chapter card painting per chapter (9, at 1024 × 576) |

### Painting briefs for the generated meshes

Each brief ends with the fixed suffix used for the Merlion: *"Square, centred, the whole object in frame with a small margin, three-quarter view from slightly above, on a plain white background, soft even studio light, no text, no people, no cast shadow on the ground."*

- **Sultan Mosque** (`painted-sultan-mosque.png`): "Subject: the Sultan Mosque (Masjid Sultan) in Kampong Glam, Singapore, the whole building as a museum miniature. A large golden onion dome on a tall many-sided drum with a black band of glass-bottle decoration at the dome's base, smaller golden domes on the corner minarets, a cream and sand-yellow prayer hall with tall arched windows, a crenellated parapet and small pointed finials, and the stepped entrance facing the viewer's left. Smooth painted finish, warm cream walls, bright gold domes."
- **The Istana** (`painted-istana.png`): "Subject: the Istana, the white Palladian state house in Singapore, the whole building as a museum miniature. Three storeys, a long white facade with a colonnaded veranda on each floor, a central tower with a small cupola, louvred shutters, a grey-green hipped roof, and a short lawn plinth under it. Clean white walls, grey-green roof, the main front facing the viewer's left."
- **Tangs and the Marriott** (`painted-tangs.png`): "Subject: the Tangs department store and the Singapore Marriott Tang Plaza Hotel on Orchard Road, as one museum miniature. A red-pillared low department store with a sweeping green glazed-tile Chinese pagoda roof with upturned eaves, joined to a slim square hotel tower whose top is crowned by a tiered green pagoda roof with upturned corners. Cream tower walls with window bands, red columns, green roof tiles, the street front facing the viewer's left."

Each generated mesh is fitted to its footprint and height in the district table (the solids stay the simple boxes listed), decimated to its LOD0 and LOD1 budgets, and baked to a 1024 albedo with occlusion. Its review sheet uses the landmarks doc's seven views. Packet A records the Space settings and the mesh's SHA-256 in the art notes, as for the Merlion, because a rerun may give a different mesh.

---

## 4. Build plan for parallel agents

### Shared files and their single owner

| File | Owner packet | What others do |
| --- | --- | --- |
| `lib/skyline-game.ts` | P0 | Never touched again this round |
| `lib/skyline-ai.ts` | P0 (exports `Mind` for the chapter bots) | Never touched |
| `lib/skyline-districts.ts` (types, `DISTRICTS`, `districtAt`) | P0 | Districts live in their own files |
| `lib/skyline-free.ts` | P0 (reads each district's `free` data; the MRT in Free Flight) | Never touched |
| `lib/skyline-suits.ts` | P0 (the `story` filter, `chapters`) | Never touched |
| `lib/skyline-world.ts`, `lib/skyline-mrt.ts`, `lib/skyline-story.ts`, `lib/skyline-story-kit.ts`, `lib/skyline-story-save.ts`, `lib/skyline-chapters.ts` (the registry) | P0 | Read only |
| `lib/skyline-scene.ts`, `lib/skyline-city.ts` | S | The chapter visuals go in each chapter's own scene file |
| `lib/skyline-story-scene.ts` (the registry of chapter drawers) | P0 creates it, S wires it | Read only |
| `app/skyline/page.tsx`, `app/skyline/sound.ts`, `app/skyline/layout.tsx` | U | Chapters raise events with names U handles generically (`toast`, `meter`, `lend`, `ride`) |
| `package.json` (the `test`, `test:skyline`, `bot:skyline` and `test:e2e:skyline` lists) | P0 adds every new file name up front | Never touched |
| `tests/skyline.mjs` (generic layout checks over all `DISTRICTS`) | P0 | Each district's specifics go in its own test |
| `tests/skyline-print.mjs` | P0 (adds `tests/skyline-chapters-print.mjs` for chapters 2+) | I retakes the Free Flight hashes if they moved |
| `tests/skyline-models.mjs` | P0 (makes it loop over every district GLB listed in the data, skipping missing files) | Each art packet adds `tests/skyline-models-<district>.mjs` for its caps |
| `art/blender/README.md`, `README.md`, `CHANGELOG.md`, `HANDOFF.md`, `docs/skyline.md` | I | Each packet writes its notes into its own doc section file `docs/skyline-chapters-notes/<packet>.md`; I folds them in |

`LODS` and `TEX` in `lib/skyline-city.ts` become data: P0 adds `lods: string[]` and `tex: string[]` to `District`, and S makes the city read them. So the art packets never edit `skyline-city.ts`.

### The packets

| Packet | Files it owns | Depends on | Checks | Size |
| --- | --- | --- | --- | --- |
| **P0: contracts and scaffold** | The shared files above marked P0; stubs that typecheck and export empty data for `lib/skyline-district-{sentosa,orchard,rochor,eastcoast,changi}.ts`, `lib/skyline-chapter-{river,chinatown,gardens,kallang,sentosa,orchard,rochor,changi}.ts` and their `-scene.ts`; empty test files `tests/skyline-district-<id>.mjs`, `tests/skyline-ch-<id>.mjs`, `tests/e2e/skyline-ch-<id>.mjs`, `tests/skyline-world.mjs`, `tests/skyline-chapters-print.mjs`; `tests/skyline-story-save.mjs` | None | typecheck, build, `test:skyline` (the story hashes unchanged), `bot:skyline`, muted e2e unchanged; save migration tests; soft-edge tests | L |
| **D-sentosa, D-orchard, D-rochor, D-eastcoast, D-changi** (5 packets) | `lib/skyline-district-<id>.ts`, `tests/skyline-district-<id>.mjs` | P0 | Layout: no overlaps, pads on roofs, rings 6 m clear, tokens outside solids, the call sweep within 80 m, stations reachable; `test:skyline` | M each |
| **A-sentosa, A-orchard, A-rochor, A-eastcoast, A-changi** (5 packets) | `art/blender/skyline_<id>.py`, `art/skyline_<id>_paint.sh`, `art/skyline_<id>_tex.py`, `public/art/skyline/<id>.glb`, `public/art/skyline/<id>/`, `public/art/skyline/night/<id>/`, `tests/skyline-models-<id>.mjs` | P0 (only for the node-name contract in this doc) | GLBs decode, node names match the data, triangle caps, every material's webp exists, review sheets looked at | L each (A-orchard and A-rochor include the Hunyuan meshes) |
| **K1: Kaki, rigs for chapters 2–5, story props** | `art/blender/skyline_kaki.py`, `public/art/skyline/kaki/` (kaki, rig-tug, rig-locker, rig-kite, rig-crawler, `props-story.glb`), `tests/skyline-models-kaki.mjs` | P0 | Clips move (the weights gate: every bone weighted, each clip watched), caps | M |
| **K2: rigs for chapters 6–9** | `art/blender/skyline_kaki_rigs2.py`, `public/art/skyline/kaki/rig-{lifter,ribbon,spray,bottler}.glb` | K1 (shares Kaki's rig and the panel tile) | As K1 | M |
| **S: scene and world** | `lib/skyline-scene.ts`, `lib/skyline-city.ts`, `lib/skyline-night-scene.ts` | P0 | Land and sea from `LAND`, the sky following the camera, the haze edge, cells culled, the `shell` drawn, new movers; muted e2e frame checks in the old districts; fps table | M |
| **U: page, HUD, sound** | `app/skyline/*`, `tests/e2e/skyline-chapters.mjs` | P0 | Chapter list, Continue, the MRT card, Kaki toasts, the "New:" line, lent-power tiles, the soft-edge cue; every action clicked in a muted browser; text readable on every card | M |
| **C-river, C-chinatown, C-gardens, C-kallang** (4 packets) | `lib/skyline-chapter-<id>.ts`, `lib/skyline-chapter-<id>-scene.ts`, `tests/skyline-ch-<id>.mjs`, `tests/e2e/skyline-ch-<id>.mjs` | P0. Kaki's art is not needed to start: placeholder boxes until K1 lands | Human-delay bots (casual and steady, help on and off, 5 seeds) clear every stage; the first-timer model clears each new idea (on ≥ 90/100, off ≥ 70/100); the chapters fingerprint; muted e2e plays each stage | L each |
| **C-sentosa, C-orchard, C-rochor, C-changi** (4 packets) | As above | P0 and that district's D packet merged (they need its pads and solids). Art may lag | As above | L each |
| **I: integration and polish** | `README.md`, `CHANGELOG.md`, `HANDOFF.md`, `docs/skyline.md`, `art/blender/README.md`, fps rows in `docs/skyline-night.md`, the `ready` flags in `lib/skyline-chapters.ts` | Everything | Full `npm test`; fps, draws and triangles in all ten districts by day and night; Free Flight hashes retaken with a reason if moved; two blind first-timer agents per chapter (muted, keys and screenshots only); the README game guide updated | M |

### What can run at the same time

- **Wave 0:** P0 alone. Everything else imports its types and registries.
- **Wave 1, after P0 lands, all at once (17 packets):**
  - The five D packets.
  - The five A packets.
  - K1.
  - S.
  - U.
  - C-river, C-chinatown, C-gardens and C-kallang.

  None of them shares a file. If fewer agents are free, start with S, U, K1, C-river and C-chinatown, then the D and A pairs one district at a time.
- **Wave 2:** K2 (after K1), and C-sentosa, C-orchard, C-rochor and C-changi (each after its D packet). They can run together.
- **Wave 3:** I. Chapters 2 to 5 may ship early, with `ready: true` and an I-lite pass, while wave 2 goes on: the new districts stay `ready: false` and the soft edge already holds the bigger map.

### Checks every packet runs

`npm run typecheck`, `npm run build`, `npm run test:skyline`, and a muted `npm run test:e2e:skyline` (Playwright with `--mute-audio`, against `npm run dev`). CI runs the full `npm test`. Any packet that touches balance numbers reruns `npm run bot:skyline`. The story's five-stage hashes in `tests/skyline-print.mjs` must never change; if they do, the packet stops and reports, it doesn't retake them.

### P0 contracts (as built, 05-12-2026)

This is what packet P0 shipped. Every wave-1 and wave-2 packet builds against it. Where it differs from the sketches above, this section wins. Nothing here changes chapter 1: the story's ten fingerprints in `tests/skyline-print.mjs` are as they were. Free Flight's two fingerprints, its bots' output and its lists (tokens, pads, calls, loops, stalls, courses, solids) are also unchanged, and `tests/skyline.mjs` pins them.

**What each stub exports, and keeps exporting.**

| File | Export | Owner |
| --- | --- | --- |
| `lib/skyline-district-<id>.ts` (sentosa, orchard, rochor, eastcoast, changi) | `export const DISTRICT: District` (type-only import from `./skyline-districts.js`) | D-<id> |
| `lib/skyline-chapter-<id>.ts` (river, chinatown, gardens, kallang, sentosa, orchard, rochor, changi) | `export const CHAPTER: Chapter` (imports only from `./skyline-story-kit.js`, plus types) | C-<id> |
| `lib/skyline-chapter-<id>-scene.ts` | `export const SCENE: ChapterDrawer` (with `id` equal to the chapter's id) | C-<id> |
| `tests/skyline-district-<id>.mjs`, `tests/skyline-ch-<id>.mjs`, `tests/e2e/skyline-ch-<id>.mjs` | test files, already in the script lists | D-<id>, C-<id> |
| `tests/skyline-models-<id>.mjs`, `tests/skyline-models-kaki.mjs` | test files, already in the script lists | A-<id>, K1 |
| `tests/e2e/skyline-chapters.mjs` | test file, already in `test:e2e:skyline` | U |
| `tests/skyline-chapters-print.mjs` | the chapters' fingerprint: add your rows to `PRINTS` (`node tests/skyline-chapters-print.mjs --print`) once your chapter plays | each C packet its own rows |

Every file name is already in `package.json`: engines in the `tsc` lists of `test`, `test:skyline` and `bot:skyline`, tests in the `node` lists. Scene files stay out of the `tsc` lists, because they need three. Nobody else edits `package.json` this round.

**The four events the page handles generically** (`Ev` in `lib/skyline-game.ts`):

- `{ k: 'toast'; text; from: 'kaki' | 'info' }` is Kaki's delivery-app notification, or a plain line.
- `{ k: 'meter'; id; label; v: number | null; max; warn }` puts up a meter, changes it, or takes it down (`v: null`).
- `{ k: 'lend'; verb }` says a suit power is lent from this stage on; the HUD shows its tile.
- `{ k: 'ride'; phase: 'open' | 'go' | 'arrive' | 'cancel'; at; to }` drives the MRT card. `open` means landed on a station: show the card, listing `FreeFlight.rides`. The page calls `rideTo(id)`, which gives `go`. `arrive` comes 3 s later (`RIDE_T`). `cancel` means the hero took off from the card.
- `edgeWarn` on any game is the soft-edge line ("Open sea ahead: turn back" or "Haze ahead: turn back") or null. It is a getter, not an event.

**How a chapter declares its stages** (`lib/skyline-story-kit.ts`). A `Chapter` has these fields:

- `n`, `id`, `district`, `also?`, `name`, `station`, `kaki { open, done, next }`, `stages: StageSpec[]`, `rules: ChapterRules` and `ready`.

A `StageSpec` has these fields:

- `id` (`'river-1'`), `name`, `idea` (the gold "New:" line), `news`, `keys`;
- `beacon [x, y, z]`, `start [x, y, z, yaw]`;
- `timer? { assist, strict }` in seconds, `lends?: VerbId`, `sky?`.

`ChapterRules` holds the stage logic. Each function is handed the game `g` and the stage number `n` (from 0):

- `begin(g, n)`: set up stage n. The common reset has already run: energy, power, drones, shots, carrying, the timer and meters.
- `tick(g, n, ev)`: runs after the hero has moved and fired.
- `goal(g, n) => Goal`.
- Optional:
  - `landed(g, n, pad, ev)`;
  - `pads(g, n)` and `solids(g, n)`: return a kept array, as these are called often;
  - `knockedOut(g, n) => string`;
  - `bot(mind, seed) => (g) => Input`.

**`bot` changed from the sketch above.** It is now a factory, so a bot can keep its own memory. Leave it out to get `goalBot`. `goalBot` is `makeBot`'s flying plus two things `makeBot` only does in chapter 1's own stages: holding C over a `pad` goal and tapping fire at a `drone` goal.

`ChapterGame` (`lib/skyline-story.ts`) gives the rules these things:

- `g.clear(ev)` clears the stage: the next beacon, or the win with Kaki's `done` and `next` toasts.
- `g.fail(why, ev)` is "Try again".
- `g.meter(id, label, v, max?, warn?, ev?)`.
- `g.pop(text, from?)` raises a toast.
- `g.lend(verb)`.
- `g.addDrone(x, y, z, { tag, hp, boss, ... })`: the doc's `g.spawnDrone`. Blasts, beams, rockets and dashes hit it as any other.
- `g.chase(d, ev)` moves a `boss: true` drone the crane-mech's way.
- `g.mover(pad, x, y, z)` moves a pad and carries a hero standing on it.
- `g.rand()` is the seeded stream.
- `g.timeLeft` and `g.meters`.
- `g.key` is the stage's stars key, `stageKey(c, s) = c * 100 + s`.
- And SkylineGame's own `hero`, `drones`, `shots`, `worker`, `carrying`, `boss`, `tow`, `hurtHero`, `nearestDrone`, `padUnder`, `stageT`, `assist`.

Stage 1 starts standing on the chapter's station pad, with Kaki's `open` toast; a later stage (Continue) starts flying in 18 m behind its start. A chapter flies over Free Flight's city (`FREE_PADS`, `FREE_SOLIDS`) plus its own district(s), even before they are ready, with the soft edge round `CORE`, whatever is ready, and its own district.

To run one, use `playChapter(chapter, mind, seed, opts)` for bots, and `new ChapterGame({ chapter, seed, assist, suit, stage, run })` for the page. Chapter files never edit `skyline-game.ts` or `skyline-ai.ts`. `tests/skyline-story.mjs` runs a four-stage fixture chapter through all of this: the beacon, a timer, a lend, a meter, a moving pad, a dome's door and oculus, the win, retry and replay.

**How a district declares itself** (`District` in `lib/skyline-districts.ts`; helpers `box`, `line`, `ring` and `block` in `lib/skyline-district-kit.ts`):

- The base fields: `id`, `name`, `bounds`, `gate [x, y, z, yaw]` (yaw is also the way a hero faces on arriving by MRT), `water`, `roads`, `landmarks` and `fillers` (`{ id, name, model: '<id>.glb#<node>', x, y, z, yaw, solids: DShape[] }`), `rows`, `trees`, `movers` (now also `cablecar`, `plane` and `bike`).
- `pads`: rooftops. Every pad id is unique across the whole city; `tests/skyline.mjs` checks this.
- `collectibles`: exactly ten tokens.
- `course`: the ring course's hoops.
- `station: { id: '<name>-mrt', name, line, x, y: 4, z, r: 5 }`.
- `cells`: culling cells for anything longer than 320 m.
- `free: { cat, kite, fall: [x, y, z, 'where'][], stalls, loops: [x, y, z][], course: { name, par } }`: the calls.
- `lods: string[]`: the nodes with a `-lod1`.
- `tex: string[]`: the tile names in `public/art/skyline/<id>/`.
- Solids may use the new `shell` (`{ k: 'shell', x, z, rx, ry, rz, t, hole, door?: { yaw, w, h } }`): a hollow dome you can fly into through its door or oculus.

**While `ready: false`, nothing in play changes.** Its solids, pads, tokens, calls, course, station and flyable ground stay out of Free Flight and the story, and the city skips it. Packet I sets `ready: true` in the district file. Once ready, its data is appended after the old lists: its ten tokens save as `TOKEN_BASE[id]` onwards (Sentosa 70, Orchard 80, `rochor` 90, East Coast 100, Changi 110), whatever order districts go ready in, so a save never mixes them up. `tests/skyline.mjs` then runs its generic checks (calls, course, tokens, rooftops, clear pads) over it automatically.

**The GLB node-name contract** (packets A-<id>):

- `public/art/skyline/<id>.glb`, meshopt-compressed.
- One node for every `model` the district names (`'<id>.glb#<node>'`), plus `<node>-lod1` for each name in `lods`, at about a third of the triangles. Anything over 1,500 triangles has one.
- Every top node sits at the origin, unturned; the city places it.
- At most 70k triangles at LOD0.
- Each material is either named for a tile in `tex`, with its webp at `public/art/skyline/<id>/<material>.webp` (and its night pair under `night/<id>/`), or a flat colour (`c-*`, or a base colour factor).
- Rows, trees and movers name nodes in `props.glb`. A new kind there needs packet S.
- `tests/skyline-models.mjs` checks all of this for any district whose GLB exists, and skips a district that is not ready and has none yet.

**How a chapter-scene file registers** (`lib/skyline-story-scene.ts`, wired by S):

- `ChapterDrawer { id; create(ctx: DrawCtx): { frame(g: ChapterGame, dt), dispose() } }`.
- `DrawCtx` is `{ scene, root, model(name) }`: `root` is the drawer's own group, which S removes and frees; `model` returns a clone of a loaded node by name, or null.
- `DRAWERS` already lists all eight `SCENE` exports, so a C packet only fills in its own file. Drawing only: a drawer reads the game and never changes it.

**Switches packet I owns:**

- `ready` in each district file.
- `LIVE` in `lib/skyline-chapters.ts`. A chapter file leaves its own `ready` false; the registry sets it from `LIVE`.
- `MRT_ON` in `lib/skyline-mrt.ts`. Free Flight's stations, their canopies and the ride card stay off until U draws the card and S draws the canopies. Tests turn the MRT on per game with `new FreeFlight({ mrt: true })`.
- Turning any of these on will move Free Flight's fingerprint. I retakes it with the reason.

**Saves:**

- `skyline-run-v2` holds `SaveV2`. `parseSaveV2(v2Raw, v1Raw)` handles migration; `recordV2(save, game, chapter, stages)` records, with chapter 1 going through `record`.
- `creditStage(suit, c, s, last, lends?)` and `chapterStars` handle the stars.
- `skyline-suit-v1` gains `chapters: number[]`. `story` now also accepts `c * 100 + s`, and `trained` keeps a verb the story trained before it is bought.
- `skyline-free-v3` gains `stations: string[]`, the stations visited. No version bump is needed for any of them: older saves read as before.

---

## 5. For the owner to decide

1. **Lent powers.** Should the story lend each power from its teaching stage (proposed), or should a chapter wait until the player has bought it in the Workshop? Lending keeps the story playable for someone who never opens Free Flight. Waiting keeps the star economy meaningful.
2. **Chapter order.** The proposal runs the existing districts first (2 to 5), because they need no new map art and can ship sooner, then the new ones. The other way would put Sentosa second, for a big new place early.
3. **East Coast and Jewel as one chapter.** They are one chapter here, with East Coast's stages leading into the airport. East Coast could instead be a chapter of its own later.
4. **Kaki.** Is a cheerful delivery assistant who takes orders too literally the right villain? It keeps fights against machines and the stolen things always go home. The alternative is a named SwarmCo owner character.
5. **The mosque.** The Sultan Mosque is scenery only, and the chapter 8 boss is placed next door at Kampong Glam Park. Is that the right line, or should it be left out of the fights' view altogether?
6. **Story skies.** Chapters 3, 4 and 7 use golden hour or dusk, where the story was always day. Is that fine?
