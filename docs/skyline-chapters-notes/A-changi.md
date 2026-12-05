# Packet A-changi: Jewel Changi's art (06-12-2026)

Files: `art/blender/skyline_changi.py`, `art/skyline_changi_paint.sh`, `art/skyline_changi_tex.py`, `public/art/skyline/changi.glb`, `public/art/skyline/changi/`, `public/art/skyline/night/changi/` and `tests/skyline-models-changi.mjs`.

## How it is made

1. **Paint.** Run `zsh art/skyline_changi_paint.sh <src>`, where `<src>` is a folder outside the repo.
   - Codex paints seven day pictures, taking `glass-a` and `esplanade` as the style reference: `jewel-glass`, `vortex-water`, `terminal`, `tower`, `runway`, and the jet's two halves, `jet-body` and `jet-tail` (the fin on a green screen).
   - It then paints each picture's night pair from that picture, so the panels and windows line up. The Vortex's night pair is its evening light show, in violet and blue.
   - A picture that already exists is skipped.
2. **Convert.** Run `python3 art/skyline_changi_tex.py <src>`. It writes:
   - `jewel-glass` at 1024 and the other four tiles at 512, into `changi/`;
   - `jet-sia`, a 1024 atlas: the fuselage's side in the top half (it wraps left to right) and the fin, cut out of its green screen with the green filled in navy, in the bottom half;
   - each tile's night painting and its `-lit` emissive map, into `night/changi/`. The jet's `-lit` keeps only the cabin windows and the floodlit gold bird.
3. **Build.** Run `blender -b -P art/blender/skyline_changi.py -- [--sheets DIR]`. It writes `public/art/skyline/changi.glb`, meshopt-compressed. `--sheets` renders the review sheets:
   - every model alone (front, quarter and far);
   - the district laid out at the data's spots (front, quarter, far, close-ups of Jewel and the airport, Canopy Park, inside Jewel, and the view through the oculus from above and from the oculus hoop);
   - each by day and by night.

No Changi model is marked Hunyuan in the design (all are Blender), so nothing went through the HF Space.

## The nodes (`changi.glb`)

Triangle counts: LOD0, then LOD1 in brackets where there is one. The cap is the design's.

| Node | Tris (LOD1) | Cap | Notes |
| --- | ---: | ---: | --- |
| `jewel` | 8,496 (2,325) | 9,000 (3,000) | **The glass doughnut itself, exactly the engine's `shell`**: the upper half of the ellipsoid rx 55, ry 36, rz 45, its top ring the oculus's circle r 9, and the door's cells (west, 16 wide, 10 tall) left out as the scene's `shellMesh` leaves them. `jewel-glass` (the diamond grid), 24 steel meridian ribs, the oculus's steel rim and a light ring (`c-light`), a granite kerb round the foot, and the door's frame and threshold |
| `vortex` | 564 | 600 | The Rain Vortex: a column r 4 from just under the oculus's rim (y 34.9) to a splash skirt r 7 at the pool, in `vortex-water`, its v running down the fall (8 m a tile); the pool r 10 (`c-water`) in a granite rim r 11 |
| `forest-valley` | 4,376 (936) | 6,000 (2,000) | The data's twenty terrace boxes, exactly (grass tops, mossy faces), open on the west; Jewel's paved floor; 46 trees (22 far), kept off the door's corridor, from under Canopy Park, out of the spiral (r < 17), and at least 2.5 m under the glass; shrubs, four little falls down the east steps, and 16 garden lamps that glow at night |
| `canopy-park` | 466 | 500 | **Its origin is the deck's top** (the data places it at y 18). Deck 20 × 14 (timber on steel, y -1 to 0), a glass rail, topiary in the four corners (the middle clear to r 5 for the pad), the Discovery Net sagging off the north side, and four hangers up to the glass |
| `terminal` | 374 | 1,000 | 120 × 40 × 16. Two storeys of `terminal` glass, a white roof band with a light line, a flat roof (the pad's middle clear to r 6, and the token 30 m east clear), plant rooms at the ends, skylights flush with the roof, the drop-off canopy on the landside (+z), four jet bridges on the airside (north) to the gates' front doors, and **the apron** the jets park on (x -70..70, z -20..-82 from the middle) in `runway`, with each gate's lead-in line under its jet |
| `tower` | 1,092 | 1,400 | Shaft r 3.3 to 3, in `tower`; a neck flaring to the cab; the cab r 7 (sloped glass) from 38, its roof top at 45 (the pad, clear to r 4.5; the masts stand at its rim, r 6); a catwalk at y 43 out to r 9 with a railing at r 8.6 (the data's cat call is at r 8.5, y 44); a low ops block at its foot on the south side |
| `skytrain` | 216 | 300 | **Its origin is the data's axis (y 8)**, 72 m along z. The track is at the axis, as the `mrt` mover's path is (the props MRT car is 3.2 wide and 3.8 tall, floor at its origin, so it can't run inside a tube r 2): a concrete beam under it on three pylons, and glass screens either side to y +2 (the capsule's top), with the car between them. Nothing stands above y +2.2, where the token and the cat call are |
| `jet` | 652 (224) | 1,800 (600) | A Singapore Airlines widebody: **its nose along +x, wheels at y 0** (the movers' way). Fuselage on the data's capsule (axis y 3, r 2.6, nose x +18.6, tail cone -18.6) in the `jet-sia` atlas's top half; the fin (base x -10.8, top y 12, back to x -19.6) in its bottom half; wings 28 m across (the gates are 30 m apart; the design's 36 would overlap the next jet by 6 m); two navy engines; the tailplane; cockpit windows; gear |
| `changi-runway` (extra) | 220 | | The runway along the east shore, 30 × 550 (z -255..295), in `runway`, threshold bars and end lights at both ends, and the taxiway west to the apron at z -170. **Origin its middle: a landmark at (1157, 0, 20), yaw 0, no solids, lays it under the plane mover's path** |

The build prints these (`STATS`) and the test checks them against the caps. LOD0 for the whole district is 16,456 triangles (counting the jet once), against the 70k cap and the design's 30k estimate.

## Materials

- **Changi's tiles** (in `changi/`, each with `night/changi/<tile>.webp` and `-lit.webp`): `jewel-glass`, `vortex-water`, `terminal`, `tower`, `jet-sia` and `runway`. Exactly the district's `tex`.
- **`grass`** is the districts round's own tile (Forest Valley's terrace tops).
- **Flat colours:** the usual `c-*` and `glass-clear`, plus Changi's own: `c-navy` (the engines, the winglets), `c-moss`, `c-bark`, `c-leaf2`, `c-flower`, `c-paving`, `c-wood`, `c-net`, `c-roof` and `c-rubber`. `c-light` is the oculus's light ring, the door's light line, the terminal's and tower's light lines, the Skytrain's side lights, the runway's end lights, Canopy Park's underglow and Forest Valley's lamps. No `c-jet` (the city draws that name as the Merlion's water).

## Matching the district data

The glb was checked against `lib/skyline-district-changi.ts` as merged. Every `model` it names is in the glb; its `lods` (`jewel`, `forest-valley`, `jet`) all have their `-lod1`; its `tex` is exactly the six tiles the glb uses. `tests/skyline-models-changi.mjs` checks these, the caps, Jewel's size against the shell, the deck and Skytrain origins, the tower's catwalk, the jet's nose, wheels, fin and span, and that the inside models stand within Jewel's foot (the build itself asserts every vertex of `vortex`, `forest-valley` and `canopy-park` is under the glass).

## For packet I (and S, D-changi, C-changi)

- **The `jewel` node draws the dome.** The brief said the scene draws the dome from the engine's numbers and the art should build what is inside it. But once `changi.glb#jewel` loads, `City.build` puts the landmark's `shell` in `modelled` (`lib/skyline-city.ts`), and the scene stops drawing its own (`lib/skyline-scene.ts`, the shells loop). The data names the node, `lods` asks for `jewel-lod1` and `tex` for `jewel-glass`, so the node can't be left out. So `jewel` is the glass, built to the engine's own numbers. The city already draws `jewel-glass` see-through (0.55) and double-sided. That follows from the code path; in the game, with Changi flipped ready, the screenshots show one dome (no doubled glass or z-fighting), but the scene's shell count wasn't measured (no hook exposes it).
- **The parked jets' yaw: change `PI` to `-PI / 2`.** One `jet` node serves both the parked jets and the `plane` mover. A mover runs a model's length along its local +x (`City.update`), so the jet's nose is +x. A landmark at yaw `-PI / 2` turns that nose to +z, onto the terminal, with the tail at z -183 (the data's tail-fin cat call at -183 sits on the fin; the tail token at -178 floats about 1 m ahead of the fin's leading edge, clear of it). At the data's `PI` the jets lie across the gates, along x, overlapping. It is draw-only: their solids are explicit capsules. In `lib/skyline-district-changi.ts`: `model: 'changi.glb#jet', x, y: 0, z: -164, yaw: -PI / 2`.
- **The runway.** `tex` lists `runway`, but no landmark places one. The terminal's apron uses the tile, so it shows in play as it is. For the runway itself, add `{ id: 'changi-runway', name: 'the runway', model: 'changi.glb#changi-runway', x: 1157, y: 0, z: 20, yaw: 0, solids: [] }` to the landmarks.
- **The Vortex doesn't fall yet.** Nothing in the city scrolls `vortex-water`. Its v runs down the fall, so a drawer (S, or C-changi's scene) that sets `map.offset.y = -t * 0.5` on the `changi/vortex-water` texture makes it pour. The night tile is the light show.
- **The Skytrain** is a guideway, not a closed tube, because the props MRT car (3.2 × 3.8, floor at the path) can't fit in a tube r 2. Its track is at the data's axis, so the `mrt` mover runs on it as the data has it, between glass screens up to the capsule's top.
- **Inside Jewel is the slow spot: about 48 to 51 fps** against the design's 60 fps budget (the e2e floor is 20). Everywhere else in Changi holds 59 to 60. Calls (about 150) and triangles are no higher inside than outside, so it looks like fill: the see-through, double-sided `jewel-glass` (the city's material settings) covers the whole screen twice when you look up from inside, over the terraces and trees. If I's fps rows show it, try the glass single-sided (`FrontSide`) or `depthWrite` off for that one material before cutting the art.
- **The jet's wingspan is 28 m**, not the design's 36, so the four parked jets 30 m apart don't overlap.

## Seen

The review sheets were rendered and looked at by day and by night, including inside Jewel through the oculus (from above, and from the oculus hoop down the Vortex). The in-game check flipped `ready` locally (not committed), with the jets at yaw `-PI / 2` and the runway placed. It was looked at from twelve spots by day and by night: the approach, the door, over the oculus, through it, inside by the Vortex and by Canopy Park, on the deck, the terminal and apron, the tower, the Skytrain, the runway and far off. There were no console errors. Frame rate on this Mac (1280 × 720, the whole city drawn): 59 fps on the approach, 48 fps inside Jewel looking up the Vortex (the see-through dome over the terraces, about 150 draw calls), and 60 over the terminal and from far off. Two faults the in-game look caught and fixed: the Vortex column and the jet fuselage were wound inside out (dark from outside). The glb is 546 KB.
