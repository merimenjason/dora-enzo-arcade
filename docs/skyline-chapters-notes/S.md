# Packet S: scene and world (05-12-2026)

Owner files: `lib/skyline-scene.ts`, `lib/skyline-city.ts`, `lib/skyline-night-scene.ts`. Built on P0's contracts in `docs/skyline-chapters.md`.

## What is built

- **Land from `LAND`.** The ground is the `LAND` polygons (mainland with its south coast, Sentosa, the two islets), triangulated once at load and merged into one mesh in the grass tile (one repeat per 10 m). The mainland's north and west sides are pushed out to 2600 m in the drawing only (`DRAWN_LAND`), so the haze never shows a false coast past the map's box. The engine's `LAND` is unchanged. The old 1600 × 700 m Strait sheet is gone: the Strait between HarbourFront and Sentosa is open water now.
- **Sea and sky follow the camera.** One sea sheet, 14 ripple periods (2520 m) across, follows the camera in whole 180 m UV steps, so the world-space ripple never jumps. It still uses the one shared water material, so it has no seams. The sky cylinder and its cap move with the camera in x and z every frame. Their y is unchanged and the far plane stays at 1400 m.
- **Haze at the soft edge.** The fog stays as before (near 180 m, far 560 m) away from the edge. From `EDGE.warn` (40 m) inside the edge of `g.region`, and past the edge, it eases (smoothstep, damped at 3/s) to near 50 m and far 220 m. Each sky's fog colour is unchanged.
- **Far towers rebuilt.** `farRing(region)` walks every rectangle edge of the region in play. It skips stretches that lie inside another rectangle or that face the sea, and puts two rows of towers 45 to 200 m past `EDGE.stop`. Every tower is at least `EDGE.back + 25` m outside the region. The ring keeps the same four facades and five shapes, still in four draw calls. With today's `REGION` that is 2,604 triangles. The ring is rebuilt when a chapter's region adds its own district, and again when the chapter ends.
- **Cells culled.** Each district builds one group per `District.cells` entry (or one group for its bounds if it has none). Every landmark, row, tree and mover goes into the nearest cell. Each cell is hidden past `CULL_AT` (450 m) from its own bounds. Marina Bay is always on. A long district's water and roads go into a `<id>-wide` group, culled on the district's whole bounds.
- **New districts render before their art lands.** A not-ready district is built only for a chapter set in it (`City.ensure`). Its glb is requested only when its `tex` list is non-empty, because a 404 counts as a page error in the browser checks. Missing models or nodes are skipped, with one console warning listing them. New-district tiles load from `art/skyline/<id>/<tile>.webp`, and their night pair from `night/<id>/<tile>.webp` and `-lit.webp`. A missing night tile falls back to the day map.
- **New movers.** `cablecar`, `plane` and `bike` come from `sentosa.glb#cable-cabin`, `changi.glb#jet` and `eastcoast.glb#bike` once those files land. Until then, each uses a primitive stand-in: a red cabin, a white jet or a cyclist. Planes pitch along their path and cable cars sway.
- **The `shell` solid.** Any `shell` in `g.solids` that no loaded landmark claims is drawn from the engine's own numbers: the upper half of an ellipsoid in the dome-glass tile (transparent, double-sided), open at the oculus (`hole`, above half height) and at the door. The door uses the same test as the engine's `pushShell`. There is a steel rim round the oculus and posts and a lintel round the door. Shells are looked for every 20 frames, and at once when a new game starts. A shell drawn by a landmark model is listed in `city.modelled` and is not drawn twice.
- **MRT station canopies.** Each station in `g.pads` gets a glass kiosk under a white roof, with a fascia in its line's colour, the pad disc on top at y 4 (matching `stationSolid`), and a sign in the line colour with the name in white bold, always facing the camera. Canopies are made on first use and hidden when the station leaves `g.pads`.
- **Other pads.** Any pad in `g.pads` that the scene doesn't already draw gets a pad disc. This covers a chapter's own pads and a not-ready district's pads. Moving pads are followed, and the goal pad among them gets the cyan glow.
- **Chapter drawers wired.** When the game is a `ChapterGame`, the scene first calls `city.extra(own not-ready districts)` and `farRing(ch.region)`. Then, once `city.ensure(own)` and `city.kaki()` have resolved, it creates `drawerFor(chapter.id).create({ scene, root, model })`. It calls `frame(g, dt)` every frame and calls `dispose()` (removing `root`, hiding the extra districts and restoring the far ring) as soon as the game in play is a different object: a new chapter, a stage restarted from the card, Free Flight or the title. `ctx.model(name)` takes `'file#node'` or a bare node name and returns a clone. A rigged node is cloned with `SkeletonUtils.clone` and carries its glb's clips on `.animations`, ready for an `AnimationMixer`.
- **Chapter 1 visuals gated.** The rings, the worker and the crane boss draw only in chapter 1's own game. A chapter's beacon comes from `g.stageDef.beacon`. Free Flight's rooftop pads and stall rows show in a chapter, because `ChapterGame` keeps them as pads and solids.

## fps table

Muted Chromium (`--mute-audio`, Metal), 1280 × 720, Free Flight, hero placed and held for 3 s, best of two runs. The machine was under heavy load from the other wave-1 agents (load average 80 to 128), so the same pass was run on `origin/main` (366af01c) straight after, on the same port, as a baseline.

| Where | Day: this branch | Day: main | Night: this branch | Night: main | Draw calls (day, branch / main) | Triangles (day, branch) |
| --- | --- | --- | --- | --- | --- | --- |
| Marina Bay | 60.0 | 60.0 | 60.0 | 60.0 | 443 / 424 | 476,721 |
| River | 60.0 | 60.0 | 60.0 | 60.0 | 156 / 157 | 268,895 |
| Chinatown | 60.0 | 60.0 | 60.0 | 60.0 | 252 / 253 | 294,059 |
| Kallang | 60.0 | 60.0 | 60.0 | 60.0 | 157 / 159 | 275,343 |
| Gardens | 45.2 | 43.3 | 57.2 | 56.7 | 490 / 509 | 488,039 |
| Haze edge, north (facing out) | 60.0 | 60.0 | 57.1 | 57.4 | 129 / 148 | 265,469 |
| Haze edge, west | 60.0 | 60.0 | 57.1 | 57.4 | 132 / 151 | 241,469 |
| Haze edge, east | 60.0 | 60.0 | 57.1 | 57.4 | 137 / 138 | 271,215 |
| Sea edge, south | 60.0 | 60.0 | 57.3 | 57.5 | 147 / 130 | 315,479 |

This branch matches main everywhere. The Gardens view at day (over 480k triangles and about 500 calls, facing the Supertrees and domes) is below 60 fps on main too, under this load. It is not a regression from this packet, but it is the place to look first if a new district adds weight near the Gardens. At the haze edge the fog is at 220 m and the draw calls drop below main's. A fixture chapter in East Coast, which is not ready, ran at 60 fps on the Marine Parade station (105 calls, 271,025 triangles, 7 cells on) and at 60 fps beside its dome `shell` (105 calls, 285,003 triangles). That fixture has the station canopy, the extra district's cells, the shell, plus a stand-in plane and stand-in bikes.

## Checks

- `npm run typecheck`, `npm run build` and `npm run test:skyline` pass. `tests/skyline-print.mjs` and the Free Flight fingerprints are unchanged (this packet changes no engine file).
- The scratch muted browser check (`s-e2e.mjs`, kept outside the repo because S owns no test file) covers: the far ring is four draw calls; fps by day and night in each district; the fog closing in at each edge (haze over 0.6, fog far under 320 m); the sky centred on the camera; the sea following in whole 180 m steps; normal fog in the middle of the map; and a fixture `ChapterGame` in East Coast (not ready). For that chapter it checks that the drawer is made, the Marine Parade canopy is drawn, the East Coast cells are on, the dome `shell` is drawn and no page errors occur. It needs two page hooks that packet U owns (see below).

## For packet I, U and the art packets

- **Page hooks (packet U):** the scene exposes `world()` (cells, far ring, fog, haze, sea and sky positions, shells, stations, drawer). A `__world: () => scene.world()` on `window.__skyline()` would let `tests/e2e/skyline-chapters.mjs` assert the drawer and canopy. Checks that switch games also need a way to set the game, such as `__set(g)`.
- **Kaki's models:** `City.kaki()` loads `art/skyline/kaki/<name>.glb` for each name in `KAKI` in `lib/skyline-city.ts`. The list is empty until packets K1 and K2 land their files, because asking for a file that isn't there logs a 404. Add each name (`kaki`, `props-story`, `rig-tug`, `rig-locker`, `rig-kite`, `rig-crawler`, `rig-lifter`, `rig-ribbon`, `rig-spray`, `rig-bottler`) when its glb lands. That is a one-line change in S's file, which packet I can fold in.
- **New-district art (A packets):** list the tiles in the district's `tex`. That is also what makes the scene ask for `<id>.glb`. Mover nodes: `sentosa.glb#cable-cabin`, `changi.glb#jet` and `eastcoast.glb#bike` (or put `cablecar`, `plane` or `bike` nodes in `props.glb`). Night pairs go in `night/<id>/<tile>.webp` and `-lit.webp`. Jewel's dome needs no model: the shell draws it. A landmark model whose `solids` include the shell takes over, and the engine-drawn shell is then hidden.
- **Drawers (C packets):** `create` runs once the chapter's district and Kaki's files are loaded, so `ctx.model()` is safe to call there. `dispose` runs when the game object changes, and after it the scene removes `root`. Put everything under `root` and you don't need to remove it yourself.
- **Flipping a district `ready`:** the scene builds it with the others at load and asks for its glb then (a missing one is skipped with a warning, but logs a 404, so land the art first). Its cells, movers and far-ring gap need no other change.
