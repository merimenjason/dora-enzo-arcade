# Packet A-eastcoast: East Coast Park's art (06-12-2026)

Files: `art/blender/skyline_eastcoast.py`, `art/skyline_eastcoast_paint.sh`, `art/skyline_eastcoast_tex.py`, `public/art/skyline/eastcoast.glb`, `public/art/skyline/eastcoast/`, `public/art/skyline/night/eastcoast/` and `tests/skyline-models-eastcoast.mjs`.

## How it is made

1. **Paint.** Run `zsh art/skyline_eastcoast_paint.sh <src>`, where `<src>` is a folder outside the repo.
   - Codex paints the five day tiles, taking `hdb` and `glass-a` as the style reference.
   - It then paints each tile's night pair, using that tile as the reference so the storeys and containers line up.
   - A picture that already exists is skipped.
2. **Convert.** Run `python3 art/skyline_eastcoast_tex.py <src>`. It writes:
   - the five tiles at 512 square, into `eastcoast/`;
   - each tile's night painting and its `-lit` emissive map, into `night/eastcoast/`.

   Moonlit casuarina foliage and the moonlit jetty deck have nothing lit, so their `-lit` maps are black.
3. **Build.** Run `blender -b -P art/blender/skyline_eastcoast.py -- [--sheets DIR]`. It writes `public/art/skyline/eastcoast.glb`, meshopt-compressed. `--sheets` renders the review sheets:
   - every model alone (front, quarter and far);
   - the district laid out at the data's spots and yaws (front, quarter, far and five close-ups);
   - each by day and by night.

No East Coast model is marked Hunyuan in the design, so everything is built by hand in Blender.

## The nodes (`eastcoast.glb`)

Triangle counts: LOD0, then LOD1 in brackets where there is one. The cap is the design's.

| Node | Tris (LOD1) | Cap | Notes |
| --- | ---: | ---: | --- |
| `hdb-slab` | 268 | 300 | 40 × 12 × 36. A void deck 3 m high (a shaded core behind cream pillars), then eleven storeys in the `hdb-slab` tile from y 3, so the tile's four storeys line up with the floors. Cream ends with a sea-green stripe. The roof is at y 36, with a parapet. The two lift motor rooms and the water tank sit at the ends (x ±15), so the middle is clear for the `mp-hdb` pad |
| `shelter` | 96 | 120 | 6 × 6. Four timber posts, a picnic table and a lamp (`c-light`). The flat roof slab is 6.2 × 6.2 with its top at y 4, for the `shelter-west` and `shelter-east` pads |
| `jetty` | 976 | 1,400 | **Built along three.js -z, so the data's yaw π turns it out to sea.** The origin is the shore end (z 118). A 6 m ramp runs up from the beach. The deck is 6 wide (x ±3) at y 2.2 to 3, out 97 m, then a 12 × 12 head to 109 m (z 215 to 227). It stands on pairs of piles and has a rail each side and round the head. Ten lamp posts (`c-light` lanterns at 6.5 to 7.1) stand at x ±2.6 from z 130 to 210, matching the data's lamp cylinders. The deck's top is the `jetty-deck` tile |
| `lagoon` | 768 | 800 | 40 × 22. A terracotta hip roof on timber columns rises from its eaves at 4 m to a flat top 20 × 10 at 6 m. That top holds the `ec-lagoon` pad (r 5), and the token 10 m west at y 8.5 is clear. There is a `c-light` line round the eaves, twelve hawker stalls with coloured signboards (no words) and steel counters, and round tables |
| `ship` | 308 (88) | 1,500 (500) | **Built along three.js z, with the bow at +z, so the data's yaw π/2 lays it along x.** Hull 70 × 12 × 8 in the `ship-hull` tile, from 0.6 m under the water so the red antifouling shows at the waterline. The two container stacks run 7 to 33 m either side of the bridge, from the deck (8) to 12.4, 13 and 12.4, in the `containers` tile. The bridge is 10 × 12 to y 18, with a clear roof (the pad). Its wings reach x ±8 at y 15.4 to 15.8, under the fall call at 7.5 m off the side (y 16). The mast is 6.5 m forward of the bridge's middle, with its yard at y 16.6, under the data's cat at y 17 |
| `playtower` | 444 | 500 | The Marine Cove play tower as a red-and-white lighthouse: an octagon about 7.2 across, in 2 m bands. The lookout deck (r 4.3, rail at r 4.2) is at y 12, for the `marine-cove` pad. A balcony juts out east at y 9.5 to 9.8 (x 3.7 to 6.3), under the data's cat at (x +5.5, y 10). A yellow tube slide runs down from the balcony, and a sandpit (r 5.5) sits round the foot |
| `bike` | 238 | 250 | One cyclist, 1.8 long and 1.7 tall: dark wheels, a blue frame, a rider in an orange top and a white helmet. **Its length is along x, with the front wheel at +x** (the city turns a mover's +x onto its heading). The origin is on the ground. S's `MOVER_NODE` already maps `bike` here |
| `eastcoast-casuarina` (extra) | 108 | | A casuarina, 13 m: a bark trunk and three drooping tiers in the `casuarina` tile |
| `eastcoast-bbq` (extra) | 36 | | A park barbecue pit, 2.4 × 1.2 |
| `eastcoast-beach` (extra) | 4 | | A 120 × 14 length of beach in `c-sand`, flat at 0.25 on its land side and sloping into the sea on +z |

The build prints these (`STATS`), and the test checks them against the caps. LOD0 for the whole district is 3,246 triangles, counting each node once. The 70k cap and the design's 15k estimate both hold. Placed, it is six slabs, ten shelters, three ships, the jetty, the lagoon and the tower: about 6.5k, plus trees and eight bikes.

## Materials

- **East Coast's tiles** (in `eastcoast/`, each with `night/eastcoast/<tile>.webp` and `-lit.webp`): `hdb-slab`, `casuarina`, `ship-hull`, `containers` and `jetty-deck`. That is exactly the data's `tex`.
- **`grass` and `bark`** are Marina Bay's tiles. The glb uses `bark` on the casuarina's trunk.
- **Flat colours:** the usual `c-*`, plus seven of East Coast's own: `c-sand`, `c-terracotta`, `c-seagreen`, `c-deck`, `c-skin`, `c-shade` and `c-timber`. `c-light` is the jetty's lanterns, the shelter lamps, the lagoon's eaves line and the ship's mast and anchor lights. It glows at night.

## Matching the district data

The glb was checked against `lib/skyline-district-eastcoast.ts` as merged. Every `model` it names is in the glb. Its `lods` (`ship`) has its `-lod1`, and its `tex` is exactly the five tiles the glb uses.

`tests/skyline-models-eastcoast.mjs` checks all of that. It also turns each landmark's model by its yaw, as the city does, and checks that it covers its solids' footprint. The slack is 1.2 m, or more where the model reaches past its solids on purpose: the ship's bridge wings, the jetty's ramp, and the tower's sandpit and slide. So a ship drawn across its solids, or a jetty pointing inland, fails. The test also checks that `bike` runs along x on the ground.

## Casuarinas

The design asks for casuarinas along the strip, with `casuarina` as an "alpha sprite". There is no `casuarina` tree kind (`props.glb` has only `palm` and `raintree`), so the data's trees are palms and raintrees.

The city's cut-out set (`ALPHA` in `lib/skyline-city.ts`) is only `raintree`, `palm` and `supertree-lattice`. A `casuarina` cut-out card would therefore draw as a solid square. So the tile is painted as solid foliage, edge to edge, and wraps the tiers of `eastcoast-casuarina`. That way the tile is used and the data's `tex` stays exact.

## For packet I (or S)

- **The `bike` mover.** `tests/skyline-models.mjs` already checks `eastcoast.glb#bike` for the `bike` kind (its `MOVER_NODE`), so no change is needed there.
- **The extras.** Nothing places them yet. To show casuarinas, BBQ pits or the sand, add fillers with no solids, for example:

  ```ts
  fillers: [
    ...line([320, 98], [910, 98], 36).filter(([x]) => Math.abs(x - 700) > 8 && (x < 836 || x > 884) && Math.abs(x - 520) > 10)
      .map(([x, z], i) => ({ id: `casuarina-${i}`, name: 'a casuarina', model: 'eastcoast.glb#eastcoast-casuarina', x, y: 0, z, yaw: i * 1.3, solids: [] })),
    ...[360, 480, 600, 720, 840].map((x, i) => ({ id: `beach-${i}`, name: 'East Coast beach', model: 'eastcoast.glb#eastcoast-beach', x, y: 0, z: 118, yaw: 0, solids: [] })),
  ],
  ```

  The review sheets show this layout. The beach pieces would sit under the jetty's ramp, which is fine.
- **The calls just off the models.** The shelter cat at (430, 5.5, 60) sits 1.5 m above a flat roof whose top is the pad height, y 4. It floats a little, as the data places it. The ship's mast cat and bridge-wing fall, and the tower's balcony cat, all have a model under them.
- **Three colourways.** The design says the ships are "instanced, three colourways by material". The data places all three as `eastcoast.glb#ship`, and the city bakes one material per name. So the variety comes from the containers tile, which mixes seven container colours. Different hulls would need `ship-b` and `ship-c` nodes and a data change, which this packet doesn't own.

## Seen

The review sheets were rendered and looked at by day and by night.

For the in-game check, `ready` was flipped locally and not committed. The game was looked at in Free Flight, muted, at 1280 × 720, from ten spots by day and by night: the station, the jetty and its head, the lagoon, the play tower, a ship and its bridge, the slabs, the strip, and far out at sea. The night tiles swap in, and the slabs' windows and the containers' floodlit patches glow. There were no console errors or warnings.

Frame rate was 58 to 60 fps everywhere, with the heaviest view at 281 draw calls and 318k triangles. The design's worst-view limit is 600 draws and 500k triangles. The far spot (z 380, and again at z 290) sits past the "open sea" line, so it shows mostly haze; its numbers still count the whole district.

The bikes were seen close up, from the east end of the path looking west. They draw as `eastcoast.glb#bike`, not the city's stand-in: an orange top, a white helmet and a blue frame. Two things for packet I or S:

- The westbound lane (z 109.5) runs on the grass beside the path, not on it.
- From x 600, no bike went by in 30 s; from x 905, two did. The city puts each mover in the cell of its path's middle point, which for a two-point path is the far end (x 915). If far cells are culled, a bike may vanish away from that end. This was not checked further.
