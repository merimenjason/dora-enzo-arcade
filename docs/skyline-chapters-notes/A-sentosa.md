# Packet A-sentosa: Sentosa's art (06-12-2026)

Files: `art/blender/skyline_sentosa.py`, `art/skyline_sentosa_paint.sh`, `art/skyline_sentosa_tex.py`, `public/art/skyline/sentosa.glb`, `public/art/skyline/sentosa/`, `public/art/skyline/night/sentosa/` and `tests/skyline-models-sentosa.mjs`.

## How it is made

1. **Paint.** Run `zsh art/skyline_sentosa_paint.sh <src>`, where `<src>` is a folder outside the repo.
   - Codex paints the eight day pictures, taking `glass-a` and `esplanade` as the style reference.
   - It then paints each picture's night pair, using that picture as the reference so the windows line up.
   - A picture that already exists is skipped.
2. **Convert.** Run `python3 art/skyline_sentosa_tex.py <src>`. It writes:
   - the six square tiles at 512, into `sentosa/`;
   - `uss-band` at 1024 × 128, cut out of a green-screen painting;
   - `uss-globe` at 1024 × 512, as an equirectangular map;
   - each tile's night painting and its `-lit` emissive map, into `night/sentosa/`.

   Codex painted the night ring band as bright as the day one, so the script shades it to night blue itself. Only the chrome letters and rims go into its `-lit` map. Moonlit sand has nothing lit, so its `-lit` is black.
3. **Build.** Run `blender -b -P art/blender/skyline_sentosa.py -- [--sheets DIR]`. It writes `public/art/skyline/sentosa.glb`, meshopt-compressed. `--sheets` renders the review sheets:
   - every model alone (front, quarter and far);
   - the district laid out at the design's spots (front, quarter, far and two close-ups);
   - each by day and by night.

No Sentosa model is marked Hunyuan in the design, so everything is built by hand in Blender and nothing went through the HF Space.

## The nodes (`sentosa.glb`)

Triangle counts: LOD0, then LOD1 in brackets where there is one. The cap is the design's.

| Node | Tris (LOD1) | Cap | Notes |
| --- | ---: | ---: | --- |
| `faber` | 836 (132) | 2,400 (800) | Hill rx 40, 30 high, rz 30. Faber Peak station sits on top (14 × 10 × 4), with a 14.4 × 11 roof at y 34 (the pad). At yaw 0, its cable hall opens east (+x), towards the tower, and the lookout deck is on the north side (-z), where the data's lookout call is |
| `vivocity` | 432 | 1,200 | 80 × 26 × 14, with a wavy roof, rooftop lawns and a pool. The front (colonnade) faces +z |
| `cable-tower` | 1,312 (380) | 1,800 (600) | Lattice tower, 6 m base, 42 m tall. **At the data's yaw 0 the head is already turned onto the bisector of the Mount Faber Line's bend** (Faber Peak, tower, Imbiah): the two cables cross it 2 m either side of the middle at y 42 |
| `cable-cabin` | 108 | 300 | **The origin is the roof's middle, 3 m under the cable**, matching the data's cabin paths (`FABER_LINE` and `SENTOSA_LINE` less 3 m). A 3 m hanger rises to the grip, which sits on the cable at y +3; the floor is at y -2.6. Its length and grip run along x, the way the scene turns a mover. S's `MOVER_NODE` already points `cablecar` here |
| `cablecar` | 108 | 300 | The same cabin again, under the movers' kind name, so `sentosa.glb#cablecar` also resolves |
| `imbiah` | 682 (198) | 2,000 (700) | Hill 70 × 60 (the data's dome, rx 35, rz 30), 18 high. Sentosa station sits on top (16 × 12 × 12), with its roof at y 30 (the pad). At yaw 0, the Mount Faber Line's hall opens north (-z) and the Sentosa Line's opens west (-x) |
| `uss-globe` | 3,572 (964) | 4,000 (1,300) | Plinth: a fountain basin r 8 and a pedestal to y 3. Globe r 5 at y 9. **`uss-ring` is a child node at the globe's middle (y 9), unturned**, and `uss-ring-lod1` hangs under `uss-globe-lod1` the same way. Turn it with `rotation.y`. The cap counts the ring |
| `hardrock` | 222 | 900 | 40 × 20, roof at 20 (the pad; the middle of the roof is clear). The porte-cochère faces +z |
| `crockfords` | 492 | 1,100 | Elliptical, 18 (x) × 12, 24 tall. A white ledge at y 19.5 to 20, reaching x ±10.9, where the data's cat call sits (x +10.5, y 20). Lift house on the roof |
| `rws-canopy` | 552 | 600 | Faceted `glass-clear` roof, 30 × 16, between y 7.5 and 8.5, on eight columns |
| `skywalk` | 600 (268) | 1,600 (550) | Lift tower 6 × 6 × 18, with a 9 × 9 top deck at y 18 (the pad). **At yaw 0 the bridge heads south-west, along the data's capsule** from (-514, 382) to (-538, 410). It is 2.4 wide and level, its deck top at y 16.5 (the capsule's top), and runs 3 to 37 m from the tower's middle, then onto a rock landing to 42 m |
| `lifeguard` | 192 | 200 | 3 × 3 cabin. A 4.4 × 4.4 deck at y 6 (the pad), with a rail on three sides. The ladder is on +z, so at the data's yaw π it faces the land |
| `beach-hut` | 80 | 150 | 4 × 4 walls, a thatched hip roof to 6 m |
| `siloso-sand` (extra) | 88 | | Siloso Beach's strip, 140 × 35, 0.4 high, sloping into the sea on +z. Nothing places it yet: a landmark at (-470, 0, 497), yaw 0, with no solids, would lay it under the palms, huts and lifeguard tower |
| `cable-span` (extra) | 32 | | One line's two cables, 4 m apart, 1 m long along +z. Scale it in z between a line's points |

The build prints these (`STATS`) and the test checks them against the caps. LOD0 for the whole district is 9,308 triangles (counting the cabin once under each name), against the 70k cap and the design's 25k estimate.

## Materials

- **Sentosa's tiles** (in `sentosa/`, each with `night/sentosa/<tile>.webp` and `-lit.webp`): `beach-hut`, `cabin-red`, `crockfords`, `hardrock`, `sand`, `uss-band` and `vivocity`.
- **`uss-globe`** is embedded in the glb, like `gopuram`, so it needs no `tex` entry. Its night pair sits in `night/sentosa/` in case a drawer wants it.
- **`grass`** is the districts round's own tile, already in Marina Bay's list.
- **Flat colours:** the usual `c-*`, plus three new ones: `c-thatch`, `c-rock` and `c-coral`. There is also `glass-clear`. `c-light` is the roof light lines on both stations; it glows at night.

## Matching the district data (PR #224)

The glb was checked against `lib/skyline-district-sentosa.ts` as merged. Every `model` it names is in the glb. Its `tex` and `lods` are exactly the tiles the glb uses and the nodes with a `-lod1`:

```ts
lods: ['faber', 'cable-tower', 'imbiah', 'uss-globe', 'skywalk'],
tex: ['beach-hut', 'cabin-red', 'crockfords', 'hardrock', 'sand', 'uss-band', 'vivocity'],
```

`tests/skyline-models-sentosa.mjs` checks all three of these.

**The node names shipped for what no landmark places** (packet I, point the data or the scene at these):

- `sentosa.glb#cable-cabin`: the cabin. S's `MOVER_NODE` already maps `cablecar` to it.
- `sentosa.glb#cablecar`: the same cabin, under the movers' kind name.
- `sentosa.glb#uss-ring`: the lettered ring. It is a child of the `uss-globe` node, at (0, 9, 0) and unturned.
- `sentosa.glb#uss-ring-lod1`: the same ring, a child of `uss-globe-lod1`.
- `sentosa.glb#cable-span`: one 1 m length of the line's two cables, for the scene to stretch along z.
- `sentosa.glb#siloso-sand`: the beach strip.

A landmark places the ring by placing `uss-globe`, since the ring is its child.

## For packet S / C-sentosa

- **The ring.** `uss-ring` (and `uss-ring-lod1`) should turn the way the Flyer's wheel does: collect both from the LOD's levels and set `rotation.y`. `lib/skyline-city.ts` only does this for `flyer` today.
- **The cables.** No code draws them yet. `cable-span` is there for whoever does: stretch it along z per span between the points of `FABER_LINE` and `SENTOSA_LINE`. Alternatively, a drawer can draw its own lines, 2 m either side of each line.
- **The cabin.** It matches the data's paths as they are, 3 m under the cable, so no data change is needed.

- **The generic model test and the cable car.** `tests/skyline-models.mjs` (line 107) expects every mover's `kind` to be a node in `props.glb`. S's `MOVER_NODE` draws `cablecar` from `sentosa.glb#cable-cabin` instead. So once D-sentosa adds the `cablecar` mover, that test fails with `props.glb#cablecar is there`. Either the test learns `MOVER_NODE`, or `props.glb` gets a `cablecar` node. That is for S or I to decide, since A-sentosa owns neither file. Since the data merged, this already fails on main's `test:skyline` as soon as `sentosa.glb` exists, because the test checks every district whose glb is there. The smallest fix is in `tests/skyline-models.mjs`: check `sentosa.glb#cablecar` (or the scene's `MOVER_NODE`) for the `cablecar` kind. This PR ships that node.
- **The kite call at the tower.** The data's kite at (-390, 41, 245), "the cable car tower crossbar", is 5 m due south of the tower's middle. The crossbar's ends lie on the bend's bisector normal, 4.5 m out at (∓3.1, ±3.3) in (x, z), so the kite floats about 3.5 m from the nearer end. Packet I may want to move it onto that end, (-393, 41, 243).

## Seen

The review sheets were rendered and looked at by day and by night. The in-game check flipped `ready` locally (not committed), with the design's placements, 17 landmarks and a 10-cabin `cablecar` mover. It was looked at from nine spots by day and by night, with no console errors and about 55 fps.
