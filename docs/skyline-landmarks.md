# Skyline Guardians: HD landmark models

The landmarks round replaces the districts round's ten landmark models (from `art/blender/skyline_city.py`) with more detailed stylised versions. Each new model is meant to drop straight in for the old one:

- it keeps the same footprint, height and solids;
- it keeps the same node names, plus a `-lod1` level at about a third of the triangles;
- anything that differs from the old model is listed under **Deviations** below.

The game draws these models: `lib/skyline-districts.ts` points the ten landmarks at `hd/`, and `lib/skyline-city.ts` loads them as described under **Integration**, which is now done.

- Script: `art/blender/skyline_landmarks.py`. It is standalone: it copies the helpers it needs and does not import `skyline_city.py`, because that script exports over the live GLBs.
- Output: `public/art/skyline/hd/`, with one meshopt GLB per landmark plus the painted `hd-*` tiles as 1024 WebP.
- Review sheets: rendered outside the repo with `--sheets`. Each sheet has three rows (old, new, LOD1) and seven views: four turntable angles, one at game distance (120 m, fov 62), one from the chase camera close up (9 m back, 3.2 m up, fov 62) and a straight side profile. The side profile looks along three.js +x, except for MBS, where it looks down the row of towers from the north so the legs' wishbone shows. The ArtScience chase is the one moved: it flies in at 22 m, 3 m over its pad, from the SkyPark side (the pad before it in stage 2), so the dished roof is in view.

```sh
blender -b -P art/blender/skyline_landmarks.py -- --src "$SKYLINE_LANDMARKS_SRC" --sheets /path/to/sheets
blender -b -P art/blender/skyline_landmarks.py -- --only mbs,helix       # rebuild some GLBs only
blender -b -P art/blender/skyline_landmarks.py -- --only merlion --from-mesh /path/to/merlion-hf.glb
blender -b -P art/blender/skyline_landmarks.py -- --only mariamman \
  --from-mesh mariamman=/path/painted-mariamman.glb --paintings /path/to/paintings
```

- `--src` is only needed when a `hd/*.webp` tile is missing; it points at the Codex paintings (`<name>.png`).
- `--from-mesh` gives the generated meshes as `name=path` pairs, for `merlion` and `mariamman`; a bare path is the Merlion's. Each can also come from `$SKYLINE_<NAME>_MESH` (`SKYLINE_MERLION_MESH`, `SKYLINE_MARIAMMAN_MESH`). See **The art** for where they come from. A landmark without its mesh is not rebuilt: a full run leaves its GLB as it is, and `--only <name>` stops with a message.
- `--paintings` (or `$SKYLINE_LANDMARKS_PAINTINGS`) is the folder with the Codex painting the untextured gopuram mesh was made from (`painted-mariamman.png`). It is projected back onto the mesh for its colour. It defaults to each mesh's own folder.
  - `SKYLINE_MERLION_DEBUG=/some/folder` also writes the raw bakes (`bakes.npz`, and `hd-mariamman-bakes.npz` and `hd-mariamman-far-bakes.npz` for the gopuram) and the mouth finder's depth map (`mouth-depth.png`) there.
- `--fast` lowers the bake samples, for quick looks.
- After export, every GLB is loaded back and checked: it decodes, every mesh has UVs, and the node names, materials, triangles and three.js bounds are reported.

## GLB layout and names

Each model is one node with its origin at the middle of its base. Its front faces +z in three.js (-Y in Blender), and units are metres. Bounds are in three.js axes (x, y up, z).

| GLB | Nodes | LOD0 tris | LOD1 tris | Bounds min → max |
| --- | --- | ---: | ---: | --- |
| `merlion.glb` | `merlion`, `merlion-lod1` | 23,000 | 7,500 | (-2.95, 0, -2.95) → (2.95, 10.7, 2.95) |
| `merlion.glb` | `merlion-spout`, `merlion-spout-lod1` | 984 | 180 | (-0.88, 0.17, 2.62) → (0.23, 8.14, 15.98) |
| `mbs.glb` | `mbs`, `mbs-lod1` | 5,754 | 1,318 | (-6.25, 0, -44) → (6.25, 63.44, 36) |
| `esplanade.glb` | `esplanade-dome`, `esplanade-dome-lod1` | 3,416 | 856 | (-1.07, 0, -0.96) → (1.05, 0.79, 0.96) |
| `helix.glb` | `helix`, `helix-lod1` | 13,780 | 3,716 | (-27.97, 0, -4.34) → (27.97, 10.44, 6.02) |
| `artscience.glb` | `artscience`, `artscience-lod1` | 11,676 | 2,996 | (-12.8, 0, -12.8) → (12.8, 26.03, 12.8) |
| `fullerton.glb` | `fullerton`, `fullerton-lod1` | 5,802 | 1,026 | (-9.35, 0, -11.35) → (9.35, 19.59, 12.17) |
| `buddha-tooth.glb` | `buddha-tooth`, `buddha-tooth-lod1` | 3,658 | 886 | (-12.5, 0, -13.49) → (12.5, 28.02, 15.1) |
| `mariamman.glb` | `mariamman`, `mariamman-lod1` | 7,510 | 1,832 | (-14, 0, -13.01) → (14, 18.44, 14.98) |
| `flyer.glb` | `flyer`, `flyer-lod1` | 552 | 240 | (-15.88, -0.45, -3.99) → (15.88, 32, 3.99) |
| `flyer.glb` | `flyer-wheel` (child of `flyer`), `flyer-wheel-lod1` | 14,672 | 3,072 | (-29.16, 0.92, -2.67) → (29.14, 59.08, 2.67) |
| `flyer.glb` | `flyer-terminal`, `flyer-terminal-lod1` | 524 | 152 | (-25.41, 0, -7.59) → (25.41, 8.6, 7.7) |
| `stadium.glb` | `stadium`, `stadium-lod1` | 7,564 | 3,796 | (-40.75, 0, -40.75) → (40.75, 27.2, 40.75) |

The `flyer-wheel` and `flyer-wheel-lod1` nodes are children of `flyer` and `flyer-lod1`. Each has its origin at the hub, 30 m up, exactly as before, so the scene can keep turning it about its own z axis.

### Materials

The scene swaps every material for a toon one by name and caches one material per name across every GLB. The rules for naming:

- **`hd-<tex>`** carries no image. The scene should load `hd/<tex>.webp` (see **Integration**). The UVs are in tile units, like every other tile, with repeat (1, 1).
  - `hd-mbs-glass`: tile 11 × 11 m.
  - `hd-esplanade-glass`: 3.2 m.
  - `hd-frp`: 7 m, with the seams running along each finger.
  - `hd-fullerton-wall`: 2.4 × 5 m, one bay and two storeys, with the windows centred between the columns.
  - `hd-temple-wall`: one storey per tile, four window bays.
  - `hd-temple-roof`: 4 m, with the tile columns running down the slope.
- **`hd-merlion`** and **`hd-esplanade`** carry their own embedded WebP images: a baked albedo and a tangent-space normal map.
  - The albedo already has ambient occlusion multiplied in (and, on the Esplanade, cavity), so it reads correctly through the scene's base-colour-only path (`old.map`).
  - `hd-esplanade` is used by `esplanade-dome-lod1` only. Its albedo is the LOD0 spikes, baked down.
- **`hd-mariamman`** (LOD0, 1024) and its **`-far`** twin (LOD1, 512) carry an embedded WebP albedo only, with occlusion in it. Each level has its own material and map: the far level is a separate decimation of the source with its own UVs (see **The art**), so the two can't share one. The names are new, so the per-name cache can't mix them with anything.
- **`gopuram`** (the old embedded Sri Mariamman painting) is no longer used by the HD models. The districts' `chinatown.glb` still uses it, so its tile stays.
- **Names shared with `skyline_city.py`** keep that script's colours exactly: `c-*`, `glass-clear`, `c-water`, `c-light`, `c-glass`, `palm`, `plaza`, `grass` and `skypark-top`.
- **New flat colours.** No districts GLB uses these names, so the per-name cache can't mix them up. The scene reads every colour from the GLB's own material (`old.color`), so no colour table needs adding:
  - `c-alu` (Esplanade sunshades, Stadium cladding)
  - `c-louvre` (Stadium stripes)
  - `c-charcoal`
  - `c-pitch`
  - `c-seat`
  - `c-ivory` (ArtScience base)
  - `c-hull` (SkyPark underside)
  - `c-glow` (Fullerton lantern glass)

## Integration (what `lib/skyline-city.ts` needs)

1. **Load the new files.** Every landmark's `model` in `lib/skyline-districts.ts` changes from a district file to its `hd/` file, with the node name unchanged. That is all ten: `merlion`, `mbs`, `esplanade-dome`, `helix`, `artscience`, `fullerton`, `buddha-tooth`, `mariamman`, `flyer` (with `flyer-terminal`) and `stadium`. For example, `kallang.glb#stadium` becomes `hd/stadium.glb#stadium`. The `bay.glb#merlion-spout` line in `skyline-city.ts` becomes `hd/merlion.glb#merlion-spout`.
2. **Texture path for `hd-` names.** Add the six `hd-*` tile names to `TEX`. Map a name `hd-x` to `art('hd/x.webp')`, because the current `tex(n)` loads `art(n + '.webp')`.
   - `hd-merlion`, `hd-esplanade`, `hd-mariamman` and `hd-mariamman-far` should *not* go in `TEX`. They bring their own map.
   - Their normal maps are optional. Passing `old.normalMap` through to the toon material would add the mesh's fine detail on the Merlion close up, but the baked albedo reads correctly without it.
3. **LODs.** Add these to `LODS`: `mbs`, `fullerton`, `buddha-tooth`, `mariamman` and `flyer-terminal`. `merlion`, `artscience`, `helix` and `stadium` are already in it.
4. **Flyer.** The `flyer` LOD needs its wheel child on both levels. `getObjectByName('flyer-wheel')` finds only LOD0's wheel, so the turning code must also turn `flyer-wheel-lod1`, or turn whichever level is visible.
5. **Esplanade.** The unit dome is baked into the merged bucket and scaled to (15, 13, 13) and (12, 10, 11). At 3.4k triangles each it is still cheap enough to keep merged.
   - LOD1 (0.86k, no spike geometry) is for a future LOD path.
   - If the domes stay merged, use LOD0 only.
6. **Merlion spout.** `merlion-spout` is the same separate pulsing node as before. It is a parabola from the new mouth, 13 m long and ending at the water.
   - Its origin is the statue's base, as before, so placing it with the Merlion's own position and yaw lines the jet up with the new mouth.
   - The mouth is found on the mesh at build time: rays cast at the face from the front give a depth map, and the mouth is the deep hole between the jaws below the nose. On the 05-12-2026 mesh it is 2.77 m out, 8.04 m up and 0.28 m to the statue's right (three.js x -0.28) in the statue's own frame; the nose is 2.86 m out and 9.05 m up.
   - The jet starts 0.14 m behind the lips and 0.07 m below the mouth's middle (2.63 m out, 7.97 m up), so it leaves from inside the open mouth, between the fangs. It runs straight out along the statue's facing.
   - The jet has its own material, `c-jet`: a see-through white toon material, so it reads as water and not as a grey pipe.
   - The scene's pulse scales x by ±4% and z by ±3% about that origin. The jet starts 2.63 m out, so its root moves by under 0.1 m, the same as the old spout.
   - A lighter `merlion-spout-lod1` is included.
7. **Colliders.** Pads, footprints and placements are unchanged. Two engine solids changed at integration to match the new shells (see **Deviations**): the Esplanade domes and the Helix. The story's bot output did not change.

## Deviations from the old footprints

- **Merlion.** It stays inside the engine's solid (r 3, 10 m) except the crown, which reaches 10.7 m as before.
  - The generated pedestal came out oval, 6.2 m across by 7.3 m deep at full height. The fit squeezes it to a circle of r 2.95, which makes the whole statue 17% shallower front to back than the mesh (x 0.96, y 0.83 of the height's scale). The head still reads in profile.
  - Above the pedestal a soft radial limit eases anything past r 2.6 back inside r 2.98. It only touches the tail's fin tips at the back and the muzzle's tip (1,252 of 20,000 vertices).

- **Fullerton.** The tiered roof lantern rises to 19.6 m (the block is 14 m).
  - It sits at the front (river) edge, its centre 9.4 m from the roof's middle, so it is well outside the pad (r 5.5).
  - The solid block is unchanged, so the lantern is decoration you can fly through.
  - The entrance steps reach 0.8 m in front of the block.
- **Buddha Tooth.** The top roof's ridge ornaments reach 28.0 m (the old model reached 28.1 m; the collider box is 24 m).
  - The front porch and steps reach 2.1 m in front of the box. They are not solid.
- **Helix.** It is gently bowed in plan, about 0.9 m at mid-span. At mid-span the bow carries the outer helix up to 0.9 m outside the engine's straight capsule (r 3.4) on one side, and leaves the same gap inside it on the other. A hero brushing the bridge at mid-span may touch air or pass slightly into the steel; widening the capsule to r 4.3 would contain it all. At integration the engine's solid became four r 3.5 capsules along the bow, which holds every strand (only the decorative pod struts poke out) and keeps the fly-under tokens at 1.8 m clear; a single r 4.3 capsule would have reached down onto them.
  - The four viewing pods hang 4.6 m off the bay side at deck height, outside the capsule. They are not solid.
- **MBS.** The plinth band is 12.5 m wide, 0.25 m more than the old ±6.25; the SkyPark edge sets the ±6.5 bounds. The SkyPark keeps the engine's park box (y 56–60, z -14 to 66 world).
  - The underside curves up to thin tips at both ends.
  - The observation pavilion and palms stand on the deck up to 63.4 m, away from the pad at its middle.
  - Each tower is two glass slabs that splay apart to the ground: the west slab leans in straight, the east slab curves, and they meet at 30 m over a gap 5.8 m wide at the base (sky shows through above a 4.5 m lobby). Above 30 m the block is plumb and 8.6 m wide (x -4.4 to 4.2), so it leaves air inside the 12 m solid above the legs. The north and south faces bow out gently, 5 m from the tower's centre line at the middle and 4.5 m at the edges, so the towers stay inside the 10 m depth. White floor bands every 2.75 m (LOD0 only) stand 7 cm proud.
  - At integration the engine's tower boxes stayed the full 12 m wide. A box stepped in to the plumb 8.6 m above 30 m left a pocket under the SkyPark's overhanging lip, and every story bot climbing the tower face wedged there; so a hero can stop up to about 1.7 m off the glass above the legs.
- **Esplanade.** The shell is no longer a hemisphere. It is pressed lower (0.7 of the unit height), narrower across (0.9) and lopsided: the -x end is fuller and higher and the crown leans 0.1 towards it. It now fills less of the unit dome: the spikes reach 0.79 up and ±0.96 across before the scene's scale, against 1.07 everywhere before. The engine's `dome` solids are still the full ellipsoids (15, 13, 13) and (12, 10, 11), so a hero would now bump into air up to about 2.7 m over the drawn crown. At integration, set the solids to about (15, 10.3, 12.5) and (12, 7.9, 10.6) to match. Done at integration: `ESPLANADE.domes` in `lib/skyline-game.ts` holds those solids, and `ESPLANADE.draw` keeps the scene's (15, 13, 13) and (12, 10, 11) model scale. The kite and fall sites over the domes came down to match.
- **ArtScience.** Ten broad, gently cupped petals of different lengths, from 17.2 m on the side facing the SkyPark (+x, -z in three.js) to 26 m on the far side. They rise out of the ground ring and lean out to 12 m, inside r 12.8. A slim ivory core flares at the top into a dish, from a rim at 19.2 m down to a rain pool at 18 m, with steel ribs on LOD0. The pad (y 19) sits over the dish. The shortest petals end below the rim, so it shows over them.
- **Mariamman.** Since 05-12-2026 the gopuram is a generated mesh; the compound (walls, hall, domes, plaza) is still parametric and unchanged. The gopuram keeps the old one's box: 12 m wide, 6 m deep from the front at -15 (three.js z 15) and 18.4 m high including the kalasams (the solid is 18). The mesh's plan was square, so the gopuram is about half as deep as the mesh against its width; from the side it reads as a slab, as the real tower's narrow side does.
- **Stadium.**
  - The roof's opening over the pitch, 30 × 44 m, is drawn closed in translucent ETFE (`glass-clear`), rimmed, with the retractable panels parked each side. The seats and pitch show through it.
  - The dome solid is unchanged. A hero landing on the crown therefore stands on the glass, not in mid-air.
  - The cladding uses the old `stadium` tile (box-mapped, 14 m), with bands of `c-louvre` stripes on the lower dome.
  - The ribs and the base ring of piers stand up to 0.35 m proud of r 40.4.
  - The rim round the opening reaches 27.2 m (the old dome was 26.5 m).
- **Flyer and terminal.**
  - The capsules are 3.6 m deep along the axle, under the 3.8 m the cat stands off.
  - The legs' base tie is a tube at ground level, and the legs' feet sink 0.45 m below it, hidden by the ground.
  - The terminal stays inside its 50 × 14 block; only the roof planters stand above 8 m, and they are clear of the pad at local x 17.

## Real dimensions (approximate, from memory)

| Landmark | Real | In game |
| --- | --- | --- |
| Merlion (1972, moved 2002) | about 8.6 m tall, on a blue mosaic wave base and a granite pedestal | 10.7 m: a 1.3 m pedestal, waves round the statue's foot up to about 3 m, the crown at 10.7 |
| Marina Bay Sands (2010) | 3 towers of 55 storeys, about 194 m; SkyPark about 340 m long, cantilever about 67 m, pool about 150 m | 56 m towers, 80 m deck |
| Esplanade (2002) | two shells about 60 m across, about 7,000 triangular aluminium sunshades | domes of 30 m and 24 m |
| Helix Bridge (2010) | about 280 m long | 55.5 m |
| ArtScience Museum (2011) | about 60 m tall, ten fingers | 26 m |
| The Fullerton (1928) | about 100 m frontage, 5 storeys | 18 × 22 × 14 m |
| Buddha Tooth Relic Temple (2007) | about 5 storeys | 24 × 26, 28 m |
| Sri Mariamman gopuram (1925 tower) | about 15 m, six tiers | 18 m |
| Singapore Flyer (2008) | 165 m tall, 150 m wheel, 28 capsules | 59 m, R 26 |
| National Stadium (2014) | dome about 310 m across, about 55,000 seats | 80 m across, 26 m tall |

## Budgets

- **Triangles, all ten landmarks:**
  - LOD0: 98,648, of which 23,000 are the Merlion.
  - LOD1: 27,570.
  - The Stadium's LOD1 is the one above a third: 3,796 against 7,564, because the dome keeps enough rings for its stripes and opening.
- **GLBs:** 4.2 MB in total, meshopt with embedded WebP.
  - The largest is `merlion.glb` at 0.81 MB: 23k + 7.5k triangles plus a 1024 albedo and normal.
  - `mariamman.glb` is next at 0.64 MB, with its gopuram's 1024 and 512 albedos.
  - The smallest is `buddha-tooth.glb` at 0.14 MB.
- **Mariamman's gopuram:** LOD0 at most 7,000 triangles and LOD1 at most 1,400; the compound adds about 500 and 430. The file is 9,342 against the test's 10,000.
  - The far gopuram is remeshed (voxels of 0.3 m) before it is decimated: the mesh's many little openings between figures are each a handle the collapse won't remove, so it stalls at about 2,100. The voxel pass closes them, and at 180 m they don't show.
- **Tiles:** eight WebP in `hd/`, 1.2 MB. `merlion-mosaic.webp` and `merlion-granite.webp` are bake sources only; the scene does not load them.
- **Merlion:** LOD0 at most 23,000 triangles, LOD1 at most 7,500, the spout 984 and 180: 31,664 against the test's 32,000 for the file. The script decimates until each level is at or under its budget.
- **Esplanade spikes:** they stand about 8.5% of the unit radius proud of the shell, about 1 m on the big dome.

Against the brief's limits:

- **LOD0 under 15k triangles** (Merlion and MBS allowed 25k):
  - Met by all but the Flyer, which is just over.
  - The Flyer is 15.2k: the wheel is 14.7k and the legs 0.55k. Its terminal is a separate node.
  - The Helix is 13.8k and ArtScience 11.7k. MBS is 5.8k.
- **LOD1 about a third of LOD0:** met by all but the Stadium (50%).
- **Textures 1024 at most:** met. No 2048 was needed; the MBS glass tile is 1024.

## The art

- **Merlion.** Remade on 05-12-2026 from a generated mesh (`merlion_source` and the functions after it in the script):
  1. **The picture.** Codex painted the statue as a museum miniature on white: `painted-merlion.png`, from the prompt "Subject: the Merlion statue at Merlion Park, Singapore, together with its plinth. A lion's head with a full sculpted mane of thick curled locks, an open roaring mouth (no water), and a fish body covered in large overlapping scales, the fish tail curling up behind; it sits on a stylised breaking-wave crest base. Creamy off-white cast concrete with subtle warm ivory tones and faint grey weathering, the eyes and mouth interior very slightly darker. The statue faces three-quarters toward the viewer's left." It was followed by a fixed suffix asking for a square, centred, three-quarter view from slightly above, a plain white background and soft even studio light.
  2. **The mesh.** The Hunyuan3D-2.1 Space (`tencent/Hunyuan3D-2.1`, `/generation_all`) turned the picture into `merlion-hf.glb`: steps 30, guidance 5.0, seed 1234, octree resolution 256, background removal on, 8,000 chunks.
     - The result is textured, with a 2048 albedo, and has 40,000 triangles. It is Y-up glTF, 1.15 × 1.36 × 1.99 units, and includes the wave base and round pedestal.
     - It is 7.5 MB, so it is not in the repo. SHA-256: `6297694b4f7825d335c319165fcd08a5a2ba68a31c66eacad14e02286bb9769c`. A new run of the Space may not give the same mesh. Any mesh of the statue facing glTF +z, with its pedestal at the bottom, goes through the same steps.
  3. **Cleaned and fitted.** The glTF importer turns it Z-up with the face on -Y, the house front. It is welded (the UV seams split it), and any loose part under 2% of the main one's vertices is dropped; this mesh is one piece, so nothing went. Then it is fitted: the pedestal's foot is centred, made a circle of r 2.95 and put at 0, and the crown at 10.7 m (see **Deviations**). The build stops if the face is not on -Y.
  4. **Decimated** to 23,000 (LOD0) and 7,500 (LOD1). LOD0 gets fresh smart UVs, with the pedestal given less of the map.
  5. **Baked** in Cycles from the 40k mesh onto LOD0 at 1024: the painting (diffuse colour), ambient occlusion, a tangent-space normal map, the position and the object-space normal.
  6. **Regraded** to the arcade's look (`merlion_grade`):
     - **Concrete.** The painting's warm cream goes. Its light and shade is kept only as soft detail, as luminance relative to the statue's median, so the dark eyes, mouth and recesses stay. It is tinted a cool off-white (sRGB 0.87, 0.89, 0.91).
     - **Baked light.** Upward faces of the painting were about 12% brighter than downward ones, so luminance is evened out by the baked normal's height.
     - **Waves.** The painted troughs are a cool grey-blue, against the warm cream (blue minus red about -0.08 against -0.25). They become the Codex mosaic tile, wrapped round the base; the crests stay concrete. Only up to 3.4 m.
     - **Pedestal.** Below 1.3 m it is the Codex granite tile wrapped round, with the painting's block joints kept as shade.
     - **Occlusion.** The fresh occlusion multiplies over everything, tinted cool.
  7. **The jet** is aimed at the mouth found on the mesh (see **Integration**, step 6).
- **Sri Mariamman's gopuram.** Remade on 05-12-2026 from a generated mesh, in the Merlion's way, by the generated-mesh section of the script (`gen_part` and the functions before it). The Buddha Tooth and ArtScience were made the same way in the same round and rejected (see below), so their prompts and meshes are listed here too.
  1. **The pictures.** Codex painted each as a museum miniature on white (`painted-mariamman.png`, and `painted-buddhatooth.png` and `painted-artscience.png` for the rejected two, 1254 × 1254). Each prompt is a subject line followed by the common suffix:
     - mariamman: "Subject: the gopuram entrance tower of the Sri Mariamman Temple in Chinatown, Singapore, with its short entrance base. A tall tapering six-tier Dravidian tower crowded with many small brightly painted sculpted Hindu deity figures, cows and ornamental niches on every tier, topped by a barrel-vault crown with a row of golden finials. Bright pastel colours: blues, pinks, yellows, greens and gold on a cream base."
     - buddhatooth: "Subject: the Buddha Tooth Relic Temple in Chinatown, Singapore. A tall Tang-dynasty style temple building of several stacked storeys with deep sweeping dark-tiled roofs with upturned eaves at every level, deep red columns and walls, gold ornament and trim, white stone base and steps at the front."
     - artscience: "Subject: the ArtScience Museum at Marina Bay, Singapore. The white lotus-flower building: ten curved petal-like 'fingers' of different heights rising from a round base and curving upward and outward, each with a flat glazed tip, smooth white fibreglass-like skin with faint panel seams, sitting on its low round podium."
     - The suffix: "Image: SQUARE 1024x1024. A single detailed collectible scale model of the subject, whole and centred, filling about 75% of the frame with clear empty margin on every side, nothing cut off. Three-quarter view from slightly above (about 25 degrees), so the front, one side and the top all show. Plain flat pure white seamless studio background, no floor texture, no ground plane, no water, no people, no trees, no railings, no text, no watermark, no props. Soft even overcast studio lighting from all sides with only a faint soft contact shadow directly under the base, no strong cast shadows, no specular glare, no rim glow. Accurate real-world proportions and silhouette, crisp readable forms, gently stylised painted look in soft warm colours like a high-quality 3D-printed and hand-painted museum miniature."
  2. **The meshes.** Hunyuan3D-2.1 (`tencent/Hunyuan3D-2.1`, the shape pipeline only) in Colab turned each picture into an untextured mesh: seed 1234, 50 steps, octree resolution 384, background removed, the largest piece kept and decimated to 60,000 faces. They are not in the repo. SHA-256:
     - `painted-mariamman.glb`: `61900e7565c58b85395aaebe361cbf4836e603b639773975bfa9ffc074a1b771`
     - `painted-buddhatooth.glb`: `e16a88f056ea0dfeb2f20010713ff65f18a177fc2f313a6efb297c4a1c7ed478`
     - `painted-artscience.glb`: `5440c5a9b3a12cad5277909e8f8b6625d0640330855f9f0a1687315c23d0ebba`
     - A photo-based Mariamman (`DSCF7892-scaled.glb`, `f27ce5c012f354cb08fc8708af5d34a9f31dac52ecbaafe112e2f39f4b270159`) came from the same run. It was not used: it carries a slab of ground and back wall, and has no painting to project.
  3. **Cleaned and fitted** like the Merlion (welded, floaters dropped), into the old gopuram's box (see **Deviations**). It was already facing glTF +z, so it is not turned.
  4. **The painting's camera.** The mesh's orthographic silhouette is matched to the painting's (everything but the white background), over yaw and pitch in 1° steps, by intersection over union; each candidate is framed to the painting by its bounds. The search keeps to the front-right (yaw 5–40° or 15–50°, pitch 8–35°), as the prompt asked, because a symmetric mesh also matches its mirror view. Found: yaw 15°, pitch 13° (IoU 0.89).
  5. **Decimated and baked.** LOD0 and LOD1 are each decimated from the 60k mesh (LOD1 after the voxel pass, see **Budgets**) and given their own smart UVs. Cycles bakes the 60k mesh onto each: ambient occlusion (2 m and 0.35 m), the position and the object-space normal. The other models are hidden from the bakes, and the low mesh is kept out of the occlusion.
  6. **Coloured** (`paint_project`, `gen_colour`). Each texel takes the painting's colour where the painting sees it: facing the camera, not hidden behind the rest of the mesh (a depth map cast along the view), and not on the background or the silhouette's rim. It also looks up its left-right and front-back mirror twins, so the unseen sides and back wear the seen ones. What no view reaches takes the painting's typical (median) colour for its height (1.5 m bands) and facing (up, sideways, down); undersides that are never seen are cream. The occlusion multiplies over it, softly, because the painting has its own shading. The gopuram's albedo is also lifted (a 0.75 gamma, and softer occlusion): its crowded figures came out darker than the old flat-painted tiers and all but vanished at night.
- **Buddha Tooth and ArtScience.** Kept hand-built. Both were remade from their generated meshes by the same steps (the Buddha Tooth fitted to the old bounds at 6,000 and 1,500 triangles; ArtScience scaled to r 12.6 and 26 m, its ground slab cut off and the old dish added over its cup) and rejected at review on 05-12-2026:
  - **ArtScience.** At game distance the generated lotus reads as a chunky pot: the fingers merge into a thick rough bowl and the added dish looks like a lid. The hand-built one is a sleek lotus whose separate fingers read from every side.
  - **Buddha Tooth.** The generated temple is busy and smeared (the painting's detail projected onto lumpy eaves), and dark at night. The hand-built red pagoda's clean storeys and tiled roofs fit the toon style better.
  - The `--from-mesh` tooling can still take a mesh for any landmark given a spec in the script; these two have none, and are built as before with their `hd-frp`, `hd-temple-wall` and `hd-temple-roof` tiles.
- **Esplanade.** Kept as it is. Its generated mesh (`painted-esplanade.glb`, `1fd41a4cd2c1425daea08d452d6a49a9a907c72214d9b3f80b3aef52ffb4f3b3`, same prompt suffix, subject "the Esplanade - Theatres on the Bay, Singapore: its two large rounded glass domes side by side, the bigger and smaller, each covered all over in thousands of triangular pointed aluminium sunshade fins that give a spiky 'durian' texture, silver-grey with a soft champagne tint, on a low curved podium.") came out smooth: the fins are a faint ripple. Cut to the big dome and decimated to the 3.4k budget, it is a soft blob with cut debris at the saddle, while the hand-built dome's spikes are what reads as the Esplanade at every distance. The scene draws one unit dome twice and ignores normal maps, so the spikes can't come from a bake either.
- **Esplanade LOD1.** The LOD0 spikes are baked onto a smooth shell in the same way.
- **Everything else** is built parametrically in the script.
- **Painted tiles.** Every tile was painted by Codex (`codex exec ... -i <style refs>`), using the districts round's reference tiles as style references. Each prompt below follows its prefix:
  - **TILE prefix** (most tiles): "Seamless tileable texture (the left edge continues into the right edge and the top into the bottom), flat front-on, evenly lit, no perspective, square: …"
  - **TOP prefix** (the roof): "Seamless tileable top-down texture (edges wrap), evenly lit, square: …"
  - **STYLE suffix**, added to every prompt: "Style: painted storybook 3D-animation look like the attached reference textures, bright tropical daylight, rich clean colour, soft brushwork. No text, no letters, no numbers, no logos, no signs with writing, no watermark."

The prompts:

- **merlion-concrete** was the old sculpt's bake source. It is retired, and the file is gone from `hd/`.
- **merlion-mosaic** (refs: a crop of the real wave base): "the glazed ceramic mosaic on the wave base of the Merlion statue in Singapore: small square glazed tiles in long level horizontal stripes running straight across the whole image, each stripe a few tiles tall: deep navy blue, rich cobalt blue, bright sky blue, a thin pale grey-white stripe, then cobalt again, repeating evenly top to bottom so the stripes wrap seamlessly. Glossy tiles with soft highlights, thin pale grout lines, slight colour variation from tile to tile. The stripes are perfectly horizontal, no curves, no waves drawn."
- **merlion-granite** (refs: granite, stone): "the grey granite block wall of the Merlion statue's pedestal at Merlion Park in Singapore: large rough-faced grey granite ashlar blocks in level courses, exactly four courses top to bottom and three blocks across, joints staggered, thin darker mortar joints, speckled grey granite with soft warm and cool flecks."
  - Both are bake sources only, like the concrete tile.
- **mbs-glass** (refs: glass-a, esplanade): "the glass curtain wall of a Marina Bay Sands hotel tower in Singapore, a section eight storeys tall and eight bays wide: blue-green reflective glass with a slim white-silver horizontal floor band at every storey (the strongest lines), thinner silver vertical mullions, soft sky and cloud reflections, a few windows a little lighter or darker."
  - It is graded on import to half saturation and 1.12 gain, because MBS's glass is a pale blue-grey.
- **esplanade-glass** (refs: glass-a, esplanade): "the inner glass skin of the Esplanade theatre domes in Singapore seen from outside up close: dark smoky blue-grey glass panes in a grid of triangular steel frames, with a warm amber-gold glow of interior lights shining through some panes."
- **frp** (refs: lotus): "the white fibre-reinforced-polymer skin of the ArtScience Museum's lotus petals in Singapore: smooth pearly white with a very faint woven fibre sheen, crossed by thin long gently curving stainless-steel seam lines running in one direction about a quarter of the width apart, soft subtle shading."
- **fullerton-wall** (refs: colonial): "one bay of the Fullerton Hotel's grey-cream granite facade in Singapore, two storeys tall: finely jointed ashlar granite blocks, one tall recessed window per storey with a dark glazed sash, a moulded granite surround and a small cornice ledge over it, no columns."
- **temple-wall** (refs: colonial): "the wall of the Buddha Tooth Relic Temple in Singapore's Chinatown, Tang dynasty style: deep vermilion-red plastered wall and round red columns, gold trim bands, and dark wooden lattice windows with gold edges, one storey tall, no roof, no eaves. Exactly four identical evenly spaced window bays across, so it repeats seamlessly side to side."
- **temple-roof** (refs: colonial, TOP prefix): "rows of dark charcoal grey-black glazed clay barrel roof tiles on a Tang-style Chinese temple roof, seen straight on: neat parallel rows of rounded cover tiles with darker channels between them, subtle sheen, slight weathering. Even tone across the whole image, exactly twelve identical tile columns, so it repeats seamlessly."

The first temple wall and roof paintings did not tile and were repainted with the "exactly four" and "exactly twelve" sentences.

## Not done

- **Supertrees.** Left as they are. The districts round's trunk, crown and lattice already read well at game distance, and a refine was not cheap enough to fit this round.
- **Esplanade terrace.** The terrace around the domes was out of scope.
