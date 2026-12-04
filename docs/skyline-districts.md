# Skyline Guardians: the districts round

Round 3 of Skyline Guardians (`/skyline`) takes the game past Marina Bay into four more parts of Singapore and upgrades the art. Phase 1 made the layout data, the models, the textures and the hero fixes; phase 2 (04-12-2026) wired them in, and the last section says what it did and where it differs from the plan. How the game plays now is in `docs/skyline.md`.

## The map

Everything is in the game's frame: metres, x east, z south (north is -z), y up, with Marina Bay the ellipse round the origin (rx 90, rz 70). The real geography is kept but compressed, so each district is a few seconds' flight from the next (15 m/s, 30 boosting).

| District | Bounds (x, z) | What is there |
| --- | --- | --- |
| Marina Bay | -178..118, -112..120 | The existing game area. The Merlion, Marina Bay Sands, ArtScience, the Esplanade, the Helix and the twelve CBD towers get new models at the engine's exact numbers, with no new solids. |
| Singapore River | -350..-60, -185..-40 | The river leaves the bay west past the Fullerton Hotel, Anderson and Cavenagh bridges and the Boat Quay shophouse row, to Clarke Quay's four warehouse terraces and canopies at the bend. |
| Chinatown | -350..-178, -50..185 | South-west, behind the CBD. Pagoda Street and Temple Street shophouse rows, the Sri Mariamman Temple with its gopuram, the Buddha Tooth Relic Temple, Maxwell Food Centre, People's Park Complex, the Pinnacle@Duxton, HDB blocks and two towers. |
| Kallang | 55..318, -318..-105 | North-east. The Singapore Flyer and its terminal, Kallang Basin, the National Stadium dome, the Singapore Indoor Stadium, an MRT viaduct and HDB blocks. |
| Gardens by the Bay | 118..292, -22..130 | East of MBS. The engine's six Supertrees plus six more, the OCBC Skyway, the Flower Dome and the Cloud Forest. |

The world bounds become `WORLD` = x -350..320, z -320..190, in place of the engine's square ±190. Each district has a gate (a spawn point and heading), pads, a ring course, collectibles, roads, mover paths and trees. All of it lives in **`lib/skyline-districts.ts`**: pure data with no imports, in the engine's own `Shape` and `Pad` shapes. It adds 88 solids (the engine has 38) and 7 pads.

A layout checker (kept out of the repo for now; phase 2 turns it into a test) compiles the data with the engine and checks it. It confirms that:

- no new solid overlaps an engine solid or another new solid, and none stands in water;
- every pad has a roof under all of it and room to stand on it;
- rings are at least 6 m from any solid, and collectibles are outside solids;
- trees are out of the water and roads are clear and dry;
- the stage rings, the pads and the starts are clear of the new solids.

It currently reports **ALL CLEAR**. It also lists what the scene must drop: six of its 18 CBD filler towers sit on the river (at x,z -190,-80, -176,-68, -162,-80, -148,-68, -134,-80 and -120,-68), and all 40 "far blocks" now fall inside the playable world.

## Models

`art/blender/skyline_city.py` builds every model in stylised toon low-poly with clear silhouettes and exports six meshopt-compressed GLBs (with `EXT_meshopt_compression`, plus `EXT_texture_webp` where a painting is embedded):

```sh
blender -b -P art/blender/skyline_city.py -- [--out public/art/skyline] [--renders DIR] [--only name,name]
```

`--renders` writes a three-quarter render of each model and a `stats.json` with triangles, three.js bounds and materials.

| File | Nodes | Size |
| --- | --- | --- |
| `bay.glb` | merlion, merlion-spout, mbs, artscience, esplanade-dome (unit size, scaled per dome), esplanade-terrace, helix, cbd-0 … cbd-11 | 648 KB |
| `river.glb` | fullerton, anderson, cavenagh, warehouse, canopy | 300 KB |
| `chinatown.glb` | mariamman, buddha-tooth, maxwell, peoples-park, pinnacle | 244 KB |
| `kallang.glb` | flyer (with the child node `flyer-wheel`), flyer-terminal, stadium, indoor-stadium, viaduct | 328 KB |
| `gardens.glb` | supertree-trunk, supertree-crown, skyway, flower-dome, cloud-forest | 365 KB |
| `props.glb` | shophouse-a … -d, hdb, tower-c, tower-d, raintree, palm, bumboat (with a `bob` clip), car, taxi, bus, mrt | 150 KB |

Models over 1,500 triangles also get a `<name>-lod1` node at about a third of the triangles: merlion, artscience, helix, anderson, stadium, supertree-crown, flower-dome and cloud-forest. The flyer's wheel (5.6k triangles) has no LOD because it turns; it is thin, and the fog hides it beyond 400 m.

### The contract with the scene

- **Orientation.** Each node's origin is the middle of its base. Its front faces +z in three.js before it is turned, and the data's `yaw` is three.js `rotation.y`. The exceptions are the skyway, which is built in world coordinates (its node sits at the origin), and the helix, which runs along local +x from end to end.
- **Named materials.** A material named after a texture in `public/art/skyline/` (such as `hdb`, `shophouse-a` or `glass-c`) carries no image in the GLB. The scene loads `<name>.webp` with `RepeatWrapping` and repeat (1, 1), because the UVs are already in tile units: one texture repeat per tile size listed in `TILE` in the script, for example 12 m for `hdb`.
- **Embedded paintings.** The three unique paintings, `gopuram`, `waterfall` and `warehouse`, are embedded as webp and fitted once across their faces.
- **Flat colours.** A material named `c-<colour>` is a flat colour and keeps its base colour. `c-light` (the Supertree canopy lights) also carries an emissive factor, so the scene should keep it bright, unlit by the toon ramp.
- **See-through materials.** `glass-clear` is see-through (alpha 0.35) and `c-water` has alpha 0.7. The scene's toon swap must keep their `transparent` flag and opacity, which it doesn't do today.
- **Alpha-cut sprites.** `raintree`, `palm` and `supertree-lattice` are alpha-cut sprites. In the toon swap they need the webp's alpha with `alphaTest` about 0.5 and `side: DoubleSide`.
- **Supertrees.** Each Supertree is `supertree-trunk` plus `supertree-crown` placed at y = h - 3. The trunk is built 30 m tall and scaled in y by h / 30 for a tree of height h (22 to 40 m), so its texture stretches at most 1.33 times. The crown is a wide inverted cone of `supertree-lattice` steel over 12 radial ribs and four rings. It flares from the trunk 10 m below its origin out to the 8 m rim 4 m above it, so its top part matches the engine's crown solid; the narrow lower funnel hugs the trunk and has no collision. It also carries a deck of steel spokes across the rim and 28 `c-light` canopy lights. In the data, `y` holds h.
- **The Flyer.** The scene turns `flyer-wheel` about its own z axis (three.js), about one turn every two minutes. The wheel's origin is the hub, 30 m up.
- **Spout and bumboat.** `merlion-spout` is a separate node so it can pulse. The `bob` clip on the bumboat loops every 4 s.

### Texture pipeline

The textures were painted with Codex and converted by two scripts:

- `art/skyline_districts_paint.py <src> <old-src> [name …]` writes the Codex job list. Its prompts give the real names, and the hero repaints say "nothing on her head".
- `art/skyline_districts_tex.py <src>` converts the paintings to webp.

All Codex output lives outside the repo, in the `<src>` folder. Two paintings were rejected and repainted: `bridge-iron` (sky showed through the ironwork) and a first `scales` (it had a seam). The scales texture in use is the seamless painting from the first `stone` prompt.

New webps, 41 files totalling 1.85 MB:

- **Tiles, 512 × 512:** hdb, glass-c, glass-d, colonial, roof-tile, canopy, temple-red, peoples-park, pinnacle, hawker-roof, stadium, indoor-stadium, dome-glass, cloud-forest, bridge-iron, stone, scales, grass, road, bark, bumboat, bus, mrt, car, shophouse-a … -d (each a whole frontage, fitted once), panel-dora and panel-enzo.
- **Water:** water-bay and water-river (512), plus `water-normal.webp` (512), a tangent-space normal map derived from water-bay's brightness.
- **Paintings:** warehouse 1024 × 512, gopuram 683 × 1024 and waterfall 288 × 512. The Merlion's face is modelled rather than painted: a painted face patch read as a mask behind the modelled snout, so it was dropped.
- **Lattice:** `supertree-lattice.webp` (512, with alpha), drawn by `art/skyline_lattice_tex.py` rather than painted, so its lines tile exactly and stay crisp.
- **Skies:** sky-golden (golden hour) and sky-dusk, 2048 × 683 like `sky.webp`.
- **Sprites with alpha:** raintree (512) and palm (512 × 341). They are used on the tree models' leaf cards and clumps.

The models also reuse round 1's textures (glass-a, glass-b, mbs-facade, lotus, esplanade, steel, plaza, roof, supertree, skypark-top). Every material name in the six GLBs resolves to a webp that exists.

### Renders

Every model and every LOD was rendered and checked on contact sheets. The six exported GLBs were also loaded back into Blender. They all decode (meshopt included), every mesh keeps its UVs, the three embedded paintings are present, `bob` is on the bumboat, and `flyer-wheel` is a child of the Flyer at the hub. An assembled 34 m Supertree was rendered from the reloaded GLB with every stripped material bound to its webp at repeat 1, as the scene will do, to check the tile-unit UV contract from the side, from below and from 100 m.

Fit against the engine's solids for the bay:

- **Exact fits:** the CBD towers, MBS, the Helix, the Esplanade domes and the terrace block. The Outdoor Theatre's seating steps, stage and canopy stand on the waterfront in front of the block (up to 13.5 m south, under 6 m tall), as decoration with no collision. No engine ring or stage start is within 12 m of them.
- **Merlion:** scaled to sit in the engine's r 3 × 10 m cylinder. Only the top of the head and mane rises to 10.7 m. The face is modelled in white stone: eyes, brows, a nose pad and the open mouth.
- **ArtScience:** a low rounded bowl on a lily pond, with ten broad fingers of varied heights. They fill the ring at the root and curve outward to rounded tips, which stay inside r 13. Their inner edges slope down to a roof pool at 18 m, the engine's cylinder top under the pad. The tips rise past it to 26 m, as decoration with no collision.
- **Warehouses and shophouses:** awnings and eaves overhang their solids by up to 1.6 m. These are decorative as well.

Several models were redone after the first pass:

- The first Merlion was built from metaballs and broke into floating lumps. It was rebuilt from lofted tubes.
- The car and taxi had oversized wheels.
- The ArtScience petals were too thin.
- The Supertree trunk was first built 1 m tall, which would have smeared its texture once scaled.
- The crown funnel was one-sided.
- After the coordinator's review, the Supertree was rebuilt (a lattice canopy, a planted trunk with steel ribs, canopy lights), as were the ArtScience lotus, the Esplanade terrace with its Outdoor Theatre, and the Merlion's face, now modelled.

The join step also had a bug that put every face in its object's first material; it is fixed.

## Budget

The target is about 60 fps with every district loaded, on the laptop-class GPUs the game already runs on.

**Triangles.** Each model's count is in the table below. With every district loaded, the new models add about **118,000 triangles**: gardens 60.5k (twelve Supertrees at 4.75k each), props 26.3k, bay 16.3k, kallang 8.8k, river 4.9k and chinatown 1.5k. That is before LODs; with the crown LOD beyond 180 m the gardens fall to about 32k. Each v2 hero is about 76k (the same as today's) and each drone or mech under 1k, so with two heroes the frame stays under about 270k triangles. That is cheap even with the outline pass, which draws the scene again.

| Model | Tris | Materials | Placed | | Model | Tris | Materials | Placed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| merlion (lod1) | 2984 (984) | 5 | 1 | | flyer | 5564 | 3 | 1 |
| merlion-spout | 200 | 1 | 1 | | flyer-terminal | 132 | 3 | 1 |
| mbs | 350 | 7 | 1 | | stadium (lod1) | 2496 (823) | 4 | 1 |
| artscience (lod1) | 3804 (1254) | 5 | 1 | | indoor-stadium | 90 | 5 | 1 |
| esplanade-dome | 1116 | 2 | 2 | | viaduct | 504 | 3 | 1 |
| esplanade-terrace | 942 | 12 | 1 | | supertree-trunk | 1120 | 2 | 12 |
| helix (lod1) | 4672 (1540) | 5 | 1 | | supertree-crown (lod1) | 3632 (1198) | 3 | 12 |
| cbd-0 … 11 | 70–106 | 5–6 | 12 | | skyway | 144 | 2 | 1 |
| fullerton | 1068 | 5 | 1 | | flower-dome (lod1) | 1796 (592) | 3 | 1 |
| anderson (lod1) | 1900 (626) | 7 | 1 | | cloud-forest (lod1) | 1578 (520) | 7 | 1 |
| cavenagh | 884 | 3 | 1 | | shophouse-a … d | 90 | 5 | 44 |
| warehouse | 138 | 8 | 4 | | hdb | 288 | 6 | 4 |
| canopy | 132 | 2 | 4 | | tower-c, tower-d | 76, 70 | 6 | 2 |
| mariamman | 666 | 7 | 1 | | raintree | 264 | 3 | 47 |
| buddha-tooth | 272 | 5 | 1 | | palm | 152 | 2 | 37 |
| maxwell | 260 | 5 | 1 | | bumboat | 226 | 6 | 5 |
| peoples-park | 108 | 5 | 1 | | car / taxi | 168 / 180 | 4 / 5 | 4 / 3 |
| pinnacle | 240 | 5 | 1 | | bus / mrt | 228 / 252 | 3 / 4 | 2 / 1 |

**Draw calls.** Draw calls are the real cost. In three.js each (mesh, material) pair is one draw. Placed one by one, the new content would cost 822 draws. With every repeated model (shophouses, trees, Supertrees, HDB, warehouses, canopies, vehicles) drawn as an `InstancedMesh` per material, it is **258**, and the shadow and outline passes roughly double or triple that. Phase 2 should bring it down further:

1. **Instancing:** everything placed more than once, as above.
2. **District culling:** hide a district's group when the camera is more than 450 m from its bounds. Fog ends at 520, and at most three districts are ever in view.
3. **LODs:** swap to `-lod1` beyond 180 m with `THREE.LOD`.
4. **Flat colours as vertex colours:** fold the `c-*` materials into one vertex-coloured toon material per GLB. This removes about 40% of the draws, since most models carry two or three `c-*` slots.
5. **Shadows:** only the landmarks and the heroes cast shadows; rows, trees and props only receive them.

Measure the baseline with `renderer.info.render.calls` in the current scene first, and keep the total under about 600 draws with every pass included.

**Textures.** The new webps total 1.85 MB on disk. On the GPU, 33 textures of 512² cost about 1 MB each with mipmaps, the 1024s about 2.7 MB each and the skies about 7.5 MB, about 55 MB in all. Load each district's textures with its models. A texture shared across districts (glass, roof-tile and so on) loads once.

**Downloads.** Six GLBs, 2.0 MB in all, plus the textures, 1.85 MB. The two v2 heroes (3.7 and 3.5 MB) replace the current ones rather than adding to them.

## Water and sky

- **Water.** Use `water-bay.webp` (bay and basin) and `water-river.webp` (river) as the toon colour map, with `water-normal.webp` as a normal map. Scroll the two at different speeds and directions (offset += dt × 0.01 and 0.006), and set `normalScale` to about 0.6 so the toon ramp shows moving bands of light without going noisy. The river is a ribbon mesh built from `RIVER` (width `RIVER_W`, 24 m) with its UVs running along the flow, so the scroll reads as current. Kallang Basin is the ellipse at (165, -235), rx 60 and rz 45.
- **Skies.** `sky-golden.webp` (golden hour) and `sky-dusk.webp` are drop-in replacements for `sky.webp`, as the same equirect strip. Pair golden hour with a warm sun (#ffcf8a, low elevation) and dusk with a lilac fog (#8e7fa8) and lit windows. One sky could be picked per stage, or by Free Flight's time of day.

## The hero fixes

The fixes are in `dora-v2.glb` and `enzo-v2.glb`, which are new files. The live `dora.glb` and `enzo.glb` are untouched.

```sh
zsh art/blender/skyline_heroes_v2.sh <src> <old-src>
```

- **Trim.** The back paintings were repainted with wide, vivid trim: orange for Dora and lime for Enzo, on the back and the thruster harness. The prompts name Dora's headwear ("nothing on her head"). From the chase camera, without the fan pack, the two now tell apart at a glance. The scene's fan pack covers part of the back, so with it on, the trim has to come from the new pack skins. That can only be checked in phase 2. `panel-dora.webp` (an orange zigzag) and `panel-enzo.webp` (lime chevrons) are new skins for the fan pack, which the scene builds from `panel.webp` today.
- **Strafe.** `art/blender/skyline_clips_v2.py` replaces only `sk-strafe-l` and `sk-strafe-r`. The body rolls 12 to 15° with a small sway, the head stays level, the lead arm reaches and the other tucks. The old clip rolled 32 to 36° and the scene banks another 22° on top (0.38 rad), which is what made it tumble. With the bank, the new clip reads as a lean.
- **Checks.** `art/blender/skyline_hero_v2.py` runs `chinchilla.py` with that clip file swapped in, so every other clip is unchanged. Skinning WEIGHTS:
  - Dora: body 10284, head 7324, tail 6569, leg.L 3305, leg.R 2619, ear.L 2959, ear.R 2912, arm.L 910, arm.R 940, root 133; loose 0.
  - Enzo: body 10061, head 7414, tail 6571, leg.L 3475, leg.R 2781, ear.L 2581, ear.R 2555, arm.L 1153, arm.R 1182, root 230; loose 0.

  `tests/skyline-models.mjs`, run against the v2 files, passes all 582 checks. That includes a body lean of more than 0.2 rad in strafe, distinct clips and skin on every bone.

## Phase 2: integration

**Done (04-12-2026).** It went to plan, with these differences:

- The scene's city is its own file, `lib/skyline-city.ts`. Rows, fillers and trees are merged per material rather than instanced (fewer draws again); the Supertree crowns and the movers are instanced.
- The bumboat bob is a 0.12 m sine in code, not the `bob` clip, so the boats stay instanced.
- The river's own painting read as a lawn from the air, so the river wears the bay's water too.
- All six CBD fillers that crossed the river went, which leaves the CBD thinner than before; a ring of 64 plain far blocks stands outside `WORLD` on three sides.
- The layout checks live in `tests/skyline.mjs` (pads clear, rings and starts in open air, every district's sites, tokens and courses, a spawn sweep of the whole map) and the GLB checks in `tests/skyline-models.mjs`. The fly-through is `bot:skyline`'s free-flight run plus a browser fly-through for the fps.

The plan as written before phase 2:

**Engine (`lib/skyline-game.ts`)**

- Import `districtSolids()`, `districtPads()`, `WORLD` and `districtAt` from `lib/skyline-districts.ts`. Append the solids to `SOLIDS` and the pads to `PADS`.
- Replace the square `BOUND` clamp with `WORLD`: clamp x and z separately.
- Add a coarse spatial grid (32 m cells) for `pushOut`. With 126 solids and two passes per tick, checking every solid would quadruple the collision cost. The grid keeps it to the few solids in the hero's cell.
- Add `district: DistrictId` to the state for the HUD label. Free Flight's events can use each district's course and collectibles, and its gate as a fast-travel point.
- Ground and water: treat the river (within `RIVER_W / 2` of `RIVER`) and the basin as water, as the bay is now.

**Scene (`lib/skyline-scene.ts`)**

- Load the six GLBs with the existing meshopt `GLTFLoader`. Place each landmark's node by `x, y, z, yaw`. Delete the old primitives for the Merlion, MBS, ArtScience, the Esplanade, the Helix, the CBD boxes and the Supertrees.
- Material swap: map each material name to `<name>.webp` with `RepeatWrapping`, map `c-*` to its base colour, and keep the transparency of `glass-clear` and `c-water`.
- Build each district in its own `Group` for culling. Use `InstancedMesh` for the shophouse rows (`rowUnits`), the trees, the Supertrees, the warehouses, the canopies, the HDB blocks and the vehicles. Use `THREE.LOD` for the six `-lod1` models.
- Movers: walk each `Mover` path at its speed, ping-pong or looping, with the vehicle facing along the path. Play the bumboat's `bob` clip and spin `flyer-wheel`.
- Remove the six river-crossing CBD filler towers. Move or delete the 40 far blocks, which now sit inside the world. Enlarge the ground plane to `WORLD` plus a margin, and extend the fog and the camera far plane to suit.
- Water: a river ribbon mesh and the basin ellipse, with the scrolling normal map described above.
- Heroes: switch to `dora-v2.glb` and `enzo-v2.glb`, and skin the fan pack with `panel-dora` or `panel-enzo` per hero. The bank (0.38 rad) can stay as it is.
- Sky: offer `sky-golden` and `sky-dusk`.
- HUD: show the district name on entry.

**Tests**

- `tests/skyline-models.mjs`: point it at the v2 heroes. Add checks that every district GLB loads, has the node names the data uses, stays inside a triangle cap per model, and uses only material names whose webp exists.
- A layout test that turns the phase 1 checker into a suite: no overlaps, pads with a roof, rings and collectibles clear, nothing in the water, stage content untouched.
- Bots: rerun `bot:skyline`, so the stages still clear with the extra solids. Add a fly-through bot that visits every district gate.
- e2e: fly to each district in the browser (muted), check that frames are drawn, read `renderer.info` and log the fps. Click every action, as always.
- Docs: update `art/blender/README.md` with the new scripts, `docs/skyline.md`, `CHANGELOG.md`, `HANDOFF.md` and the README game guide.
